/** The harness hook scripts, relative to the project root. */
export const STOP_GATE_SCRIPT = ".agent-kit/stop-gate.mjs";
export const SENSE_SCRIPT = ".agent-kit/sense.mjs";
/** Generous: the stop-gate runs the project's whole test suite. Units differ per tool (seconds or milliseconds). */
const STOP_TIMEOUT_S = 600;
const SENSE_TIMEOUT_S = 120;
/** How each tool runs a kit script, from its hooks docs: where its hooks start and which variable names the project. */
function command(format, script, extra = "") {
    const from = { "claude-settings": "claude", "codex-hooks": "codex", "cursor-hooks": "cursor", "copilot-hooks": "copilot", "gemini-settings": "gemini", "augment-settings": "augment", "devin-hooks-v1": "devin", "antigravity-hooks": "antigravity" }[format];
    const run = (prefix) => `node "${prefix}/${script}" --from ${from}${extra}`;
    switch (format) {
        case "claude-settings":
            return run("$CLAUDE_PROJECT_DIR");
        case "codex-hooks":
            // Codex runs hooks in the session's folder and names no project variable; its docs use git for the root.
            return run("$(git rev-parse --show-toplevel)");
        case "gemini-settings":
            return run("$GEMINI_PROJECT_DIR");
        case "augment-settings":
            return run("$AUGMENT_PROJECT_DIR");
        case "devin-hooks-v1":
            return run("$DEVIN_PROJECT_DIR");
        case "cursor-hooks":
        case "copilot-hooks":
        case "antigravity-hooks":
            // Cursor runs project hooks from the project root; the Copilot entry sets cwd to the repository root;
            // Antigravity's own examples run project-relative commands (./scripts/lint.sh).
            return `node ${script} --from ${from}${extra}`;
    }
}
/** One Claude-style matcher group (Claude Code, Codex, Gemini CLI and Augment share this shape). */
function group(handler, matcher) {
    return matcher === undefined ? { hooks: [handler] } : { matcher, hooks: [handler] };
}
/** The stop-gate entry for a tool, in its documented format. */
export function stopHookAddition(format) {
    const cmd = command(format, STOP_GATE_SCRIPT);
    switch (format) {
        case "claude-settings":
        case "codex-hooks":
            return { path: ["hooks", "Stop"], items: [group({ type: "command", command: cmd, timeout: STOP_TIMEOUT_S })], identity: "hooks.*.command" };
        case "gemini-settings":
            return {
                path: ["hooks", "AfterAgent"],
                items: [group({ name: "agent-kit-stop-gate", type: "command", command: cmd, timeout: STOP_TIMEOUT_S * 1000 }, "*")],
                identity: "hooks.*.command",
            };
        case "cursor-hooks":
            return { path: ["hooks", "stop"], items: [{ command: cmd, timeout: STOP_TIMEOUT_S, loop_limit: 3 }], identity: "command" };
        case "copilot-hooks":
            return { path: ["hooks", "agentStop"], items: [{ type: "command", command: cmd, cwd: ".", timeoutSec: STOP_TIMEOUT_S }], identity: "command" };
        case "devin-hooks-v1":
            // In .devin/hooks.v1.json the whole file is the hooks object.
            return { path: ["Stop"], items: [group({ type: "command", command: cmd, timeout: STOP_TIMEOUT_S })], identity: "hooks.*.command" };
        case "antigravity-hooks":
            // .agents/hooks.json is keyed by hook name, each holding its events.
            return { path: ["agent-kit-stop-gate", "Stop"], items: [{ type: "command", command: cmd, timeout: STOP_TIMEOUT_S }], identity: "command" };
        case "augment-settings":
            throw new Error("Augment has no blocking stop hook; its profile must not ask for one.");
    }
}
/**
 * The after-edit entry for a tool. With `withFormat`, the same entry formats the file first (Claude Code runs an
 * event's hooks in parallel, so a separate format entry could race the checks).
 */
export function senseHookAddition(format, withFormat = false) {
    const cmd = command(format, SENSE_SCRIPT, withFormat ? " --format" : "");
    switch (format) {
        case "claude-settings":
            return { path: ["hooks", "PostToolUse"], items: [group({ type: "command", command: cmd, timeout: SENSE_TIMEOUT_S }, "Edit|MultiEdit|Write")], identity: "hooks.*.command" };
        case "codex-hooks":
            return { path: ["hooks", "PostToolUse"], items: [group({ type: "command", command: cmd, timeout: SENSE_TIMEOUT_S }, "apply_patch|Edit|Write")], identity: "hooks.*.command" };
        case "gemini-settings":
            return {
                path: ["hooks", "AfterTool"],
                items: [group({ name: "agent-kit-sense", type: "command", command: cmd, timeout: SENSE_TIMEOUT_S * 1000 }, "write_file|replace")],
                identity: "hooks.*.command",
            };
        case "augment-settings":
            return { path: ["hooks", "PostToolUse"], items: [group({ type: "command", command: cmd, timeout: SENSE_TIMEOUT_S * 1000 }, "edit|write")], identity: "hooks.*.command" };
        case "devin-hooks-v1":
            return { path: ["PostToolUse"], items: [group({ type: "command", command: cmd, timeout: SENSE_TIMEOUT_S }, "^(write|edit|apply_patch)$")], identity: "hooks.*.command" };
        case "cursor-hooks":
            return { path: ["hooks", "postToolUse"], items: [{ command: cmd, matcher: "Write", timeout: SENSE_TIMEOUT_S }], identity: "command" };
        case "copilot-hooks":
            return { path: ["hooks", "postToolUse"], items: [{ type: "command", command: cmd, matcher: "create|edit", cwd: ".", timeoutSec: SENSE_TIMEOUT_S }], identity: "command" };
        case "antigravity-hooks":
            throw new Error("Antigravity's PostToolUse hook can't send text back; its profile must not ask for a sense hook.");
    }
}
/** The starting object for a new hooks file. */
export function harnessHookSeed(format) {
    return format === "cursor-hooks" || format === "copilot-hooks" ? { version: 1 } : {};
}
