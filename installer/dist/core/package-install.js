import { spawnSync } from "node:child_process";
import path from "node:path";
import { detectStack } from "./packages.js";
import { realpathAllowingMissing } from "./paths.js";
import { fileAction } from "./plan.js";
import { hasProjectSection, renderProjectSection, suggestProjectInfo } from "./project-info.js";
import { readRecord } from "./record.js";
import { suggestChecks } from "./suggest-checks.js";
import { KIT_STATE_DIR, OLD_STATE_DIR, projectTarget, readTargetFile, usesOldFolder } from "./target.js";
const CLAUDE_IMPORT = "@AGENTS.md";
/** The kit installed in a folder above this one, in the same git repository; null when there is none. */
export function findParentInstall(manifest, target) {
    const git = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: target.root, encoding: "utf8" });
    if (git.status !== 0)
        return null;
    const top = realpathAllowingMissing(git.stdout.trim());
    for (let dir = target.root; dir !== top && path.dirname(dir) !== dir;) {
        dir = path.dirname(dir);
        const record = readRecord(projectTarget(dir), manifest);
        if (record)
            return { root: dir, record, folder: path.relative(dir, target.root).split(path.sep).join("/") };
    }
    return null;
}
/**
 * For a package of a repository that already has the kit: only the package's own project section. AI tools read it
 * together with the root's rules, so the rules aren't repeated. The files are the user's: nothing is recorded.
 */
export function planPackage(target, parent, projectInfo) {
    const plan = { target, selected: [], tools: [], actions: [], blockers: [], notes: [], updatesRecord: false };
    const append = (file, text, summary) => {
        const before = readTargetFile(target, file);
        const after = before === null || before.trim() === "" ? text : `${before.trimEnd()}\n\n${text}`;
        plan.actions.push(fileAction({ path: file, kind: before === null ? "CREATE" : "APPEND", componentIds: [], toolIds: [], before, after, summary, userOwned: true }));
    };
    try {
        const section = renderProjectSection(projectInfo ?? suggestProjectInfo(target, detectStack(target.root, parent.root), parent.root));
        if (section === null)
            plan.notes.push("Nothing to describe here yet. Run this again once the package has its project files.");
        else if (!hasProjectSection(target))
            append("AGENTS.md", section, "This package's own project section. It's yours to edit.");
        const claudeMd = readTargetFile(target, "CLAUDE.md");
        const hasAgentsMd = plan.actions.length > 0 || readTargetFile(target, "AGENTS.md") !== null;
        if (hasAgentsMd && parent.record.tools.includes("claude-code") && !claudeMd?.split(/\r?\n/).includes(CLAUDE_IMPORT)) {
            append("CLAUDE.md", `${CLAUDE_IMPORT}\n`, "Lets Claude Code read this package's AGENTS.md.");
        }
        const checks = suggestChecks(target, parent.folder);
        if (checks)
            plan.notes.push(`To check this package, add these lines to ${path.join(parent.root, usesOldFolder(projectTarget(parent.root)) ? OLD_STATE_DIR : KIT_STATE_DIR, "checks.conf")} (if they aren't there yet):\n${checks.trimEnd()}`);
    }
    catch (error) {
        plan.blockers.push(error.message);
    }
    return plan;
}
