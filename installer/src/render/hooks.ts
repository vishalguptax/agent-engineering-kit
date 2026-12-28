import type { ArrayAddition, JsonObject } from "../core/json-merge.js";
import type { HookSpec } from "../tools/profiles.js";

export type FormatHookKind = Exclude<HookSpec, { kind: "note" }>["kind"];

/** Where the hook script lives, relative to the project root (or to ~/.claude in a global Claude install). */
export const FORMAT_SCRIPT = ".dayonekit/format.mjs";

/**
 * The format-on-edit hook entry for a tool, in its documented format. Each entry calls
 * `node .dayonekit/format.mjs --from <tool>`, so the script reads exactly that tool's payload.
 */
export function formatHookAddition(kind: FormatHookKind, mode: "project" | "global" = "project"): ArrayAddition {
  switch (kind) {
    case "claude-settings": {
      const script = mode === "global" ? `$HOME/.claude/${FORMAT_SCRIPT}` : `$CLAUDE_PROJECT_DIR/${FORMAT_SCRIPT}`;
      return {
        path: ["hooks", "PostToolUse"],
        items: [{ matcher: "Edit|MultiEdit|Write", hooks: [{ type: "command", command: `node "${script}" --from claude`, timeout: 30 }] }],
        identity: "hooks.*.command",
      };
    }
    case "cursor-hooks":
      // Cursor runs project hooks from the project root.
      return { path: ["hooks", "afterFileEdit"], items: [{ command: `node ${FORMAT_SCRIPT} --from cursor` }], identity: "command" };
    case "devin-hooks": {
      // Windsurf/Devin runs `command` with bash and `powershell` on Windows, from the workspace root.
      const command = `node ${FORMAT_SCRIPT} --from devin`;
      return { path: ["hooks", "post_write_code"], items: [{ command, powershell: command, show_output: false }], identity: "command" };
    }
  }
}

/** Where the notification script lives, relative to the project root (or to ~/.claude in a global Claude install). */
export const NOTIFY_SCRIPT = ".dayonekit/notify.mjs";
export type NotifyHookKind = "claude-settings" | "copilot-hooks";

/** The notification hook entries for a tool: only events that mean the user is needed, from its hooks docs. */
export function notifyHookAdditions(kind: NotifyHookKind, mode: "project" | "global" = "project"): ArrayAddition[] {
  if (kind === "copilot-hooks") {
    const item = { type: "command", command: `node ${NOTIFY_SCRIPT} --from copilot`, matcher: "permission_prompt|elicitation_dialog", cwd: ".", timeoutSec: 10 };
    return [{ path: ["hooks", "notification"], items: [item], identity: "command" }];
  }
  const folder = mode === "global" ? "$HOME/.claude" : "$CLAUDE_PROJECT_DIR";
  const hooks = [{ type: "command", command: `node "${folder}/${NOTIFY_SCRIPT}" --from claude`, timeout: 10 }];
  const matcher = "permission_prompt|idle_prompt|elicitation_dialog|elicitation_url_dialog|agent_needs_input|agent_completed|quota_auto_resume_stale|quota_auto_resume_disabled";
  return [
    { path: ["hooks", "Notification"], items: [{ matcher, hooks }], identity: "hooks.*.command" },
    { path: ["hooks", "StopFailure"], items: [{ hooks }], identity: "hooks.*.command" },
  ];
}

/** The starting object for a new hooks file. */
export function formatHookSeed(kind: FormatHookKind): JsonObject {
  return kind === "cursor-hooks" ? { version: 1 } : {};
}
