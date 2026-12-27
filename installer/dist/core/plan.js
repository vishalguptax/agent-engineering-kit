import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import { findCollisions } from "../tools/collisions.js";
import { RUN_SCRIPT } from "../render/hook-runner.js";
import { toolById } from "../tools/profiles.js";
import { unifiedDiff } from "./diff.js";
import { combineAdded, isEmptyAdded, mergeJson, staleAdded, subtractAdded, unmergeJson } from "./json-merge.js";
import { ANTI_CHEAT_ALLOW, CHECK_SCRIPT, CHECKS_CONF, hasCommands, hookPlacement, isKitHook, OLD_CHECK_SCRIPT, PRE_COMMIT_HOOK, PROTECTED_LIST, renderChecksConf } from "./checks.js";
import { HARNESS_CONF } from "./harness.js";
import { readKitFile } from "./kit.js";
import { hasNode } from "./node.js";
import { desiredLayout } from "./layout.js";
import { PathSafetyError, resolveInside } from "./paths.js";
import { detectStack } from "./packages.js";
import { extractProjectTemplate, hasProjectSection, prefillTemplate, renderProjectSection, suggestProjectInfo } from "./project-info.js";
import { findEntry, hasLegacyRecord, hashText, isBeforeRename, readRecord } from "./record.js";
import { hasBlock, insertBeforeBlock, upsertBlock } from "./text-block.js";
import { absolute, KIT_STATE_DIR, moveProblem, OLD_STATE_DIR, readTargetFile, usesOldFolder } from "./target.js";
import { suggestChecks } from "./suggest-checks.js";
import { planRemovals } from "./uninstall.js";
export const CONFLICT_CHOICES = ["keep", "kit", "kit-new"];
/**
 * Works out every change needed so the target holds exactly what the selected components need for the selected
 * tools: new and changed files, and removal of kit files that are no longer needed. Reads files, never writes.
 */
export function planInstall({ manifest, target, selected, tools: toolIds, projectInfo, homeDir = os.homedir(), checks, harness, nodeAvailable = hasNode() }) {
    const plan = { target, selected, tools: toolIds, actions: [], blockers: [], notes: [], updatesRecord: false };
    if (target.mode === "global" && toolIds.some((id) => id !== "claude-code")) {
        return { ...plan, blockers: ["Global installs (~/.claude) are for Claude Code only. Install other tools per project."] };
    }
    let record;
    try {
        record = readRecord(target, manifest);
    }
    catch (error) {
        return { ...plan, blockers: [error.message] };
    }
    const problem = moveProblem(target);
    if (problem)
        return { ...plan, blockers: [problem] };
    const tools = toolIds.map(toolById);
    const components = manifest.components.filter((c) => selected.includes(c.id));
    const attempt = (step) => {
        try {
            step();
        }
        catch (error) {
            plan.blockers.push(error.message);
        }
    };
    attempt(() => {
        const checksArtifact = target.mode === "project" ? components.flatMap((c) => c.artifacts).find((a) => a.kind === "checks") : undefined;
        const suggested = checksArtifact ? suggestChecks(target) : "";
        const currentConf = checksArtifact ? readTargetFile(target, CHECKS_CONF) : null;
        const needsCommands = currentConf !== null && !hasCommands(currentConf);
        if (needsCommands && checks === undefined && suggested !== "") {
            plan.notes.push(`Checks: ${CHECKS_CONF} has no commands, so nothing is checked. Found in this project (add the ones you want):\n${suggested.trimEnd()}`);
        }
        else if (currentConf !== null && !needsCommands && checks !== undefined && currentConf !== renderChecksConf(checks)) {
            plan.notes.push(`Checks: ${CHECKS_CONF} already exists, so it was kept and the commands you entered weren't written. Edit it to change the checks.`);
        }
        const layout = desiredLayout({
            manifest,
            target,
            components,
            tools,
            checks: checks ?? suggested,
            hookPlacement: checksArtifact ? hookPlacement(target, readKitFile(manifest, checksArtifact.source, target), antiCheatScript(manifest, components, target)) : undefined,
            harness,
            // Sticky: once a project uses run.sh, a teammate with Node keeps it.
            useRunner: !nodeAvailable || findEntry(record, RUN_SCRIPT) !== undefined,
        });
        if (checksArtifact && needsOldCheckScript(target, record)) {
            const content = readKitFile(manifest, checksArtifact.source, target);
            layout.files.push({ kind: "copy", path: OLD_CHECK_SCRIPT, content, componentIds: ["checks"], toolIds });
        }
        const profile = layout.files.find((f) => f.path === HARNESS_CONF);
        const existingProfile = profile ? readTargetFile(target, HARNESS_CONF) : null;
        if (profile?.kind === "copy" && existingProfile !== null && existingProfile !== profile.content) {
            plan.notes.push(`Harness Profile: ${HARNESS_CONF} already exists, so it was kept and your answers weren't written. Edit it (and the "## Harness Profile" section in AGENTS.md) to change them.`);
        }
        plan.notes.push(...layout.notes);
        for (const file of layout.files)
            attempt(() => plan.actions.push(planFile(file, { manifest, target, record, projectInfo, notes: plan.notes })));
        const confAction = plan.actions.find((a) => a.path === CHECKS_CONF && (a.kind === "SKIP" || a.kind === "UPDATE"));
        if (confAction && needsCommands && checks && hasCommands(checks)) {
            const after = `${confAction.after.trimEnd()}\n\n${checks.trim()}\n`;
            Object.assign(confAction, fileAction({ ...confAction, kind: "APPEND", after, summary: "It has no commands yet, so yours are added at the end." }));
        }
        if (isBeforeRename(record))
            attempt(() => plan.actions.push(...renameInOwnFiles(target, plan.actions)));
        if (record)
            attempt(() => plan.actions.push(...planRemovals(target, record, new Set(layout.files.map((f) => f.path)))));
    });
    if (usesOldFolder(target)) {
        plan.notes.unshift(`The kit's folder ${OLD_STATE_DIR}/ is now ${KIT_STATE_DIR}/. It's moved with everything in it: your check commands, plans and settings.`);
    }
    if (isBeforeRename(record))
        plan.notes.push(...oldNameNotes(target, plan.actions));
    if (target.mode === "project") {
        plan.notes.push(...projectChecksNotes(target, record, selected));
        plan.notes.push(...toolWarnings(target, tools));
        attempt(() => plan.notes.push(...collisionNotes(target, tools, components, homeDir)));
        plan.notes.push(...plansFolderNotes(target, components, projectInfo));
    }
    plan.blockers.push(...pathBlockers(target, plan.actions));
    plan.updatesRecord = recordChanges(target, record, plan);
    return plan;
}
/** Whether running the plan changes anything: a file (a conflict counts only if not kept) or the install record. */
export function hasChanges(plan, isConflictKept) {
    return plan.updatesRecord || plan.actions.some((a) => a.kind !== "SKIP" && !(a.kind === "CONFLICT" && isConflictKept(a.path)));
}
/** The kit's anti-cheat script when it's selected: the only version the pre-commit hook may run. */
function antiCheatScript(manifest, components, target) {
    const artifact = components.flatMap((c) => c.artifacts).find((a) => a.kind === "anti-cheat");
    return artifact?.kind === "anti-cheat" ? readKitFile(manifest, artifact.source, target) : null;
}
function recordChanges(target, record, plan) {
    if (hasLegacyRecord(target) || isBeforeRename(record) || plan.actions.some((a) => a.dropEntry))
        return true;
    if (!record)
        return false;
    if (!sameSet(record.components, plan.selected) || !sameSet(record.tools, plan.tools))
        return true;
    return plan.actions.some((a) => {
        const entry = a.kind === "SKIP" ? findEntry(record, a.path) : undefined;
        return entry !== undefined && (!sameSet(entry.componentIds, a.componentIds) || !sameSet(entry.toolIds, a.toolIds));
    });
}
function sameSet(a, b) {
    return a.length === b.length && a.every((x) => b.includes(x));
}
/** Every action's path must resolve inside the target (no traversal, no symlink escapes). */
export function pathBlockers(target, actions) {
    return actions.flatMap((action) => {
        try {
            resolveInside(target.root, action.path);
            return [];
        }
        catch (error) {
            return [error.message];
        }
    });
}
export function fileAction(fields) {
    return { ...fields, diff: unifiedDiff(fields.before, fields.after) };
}
function renameFolderIn(text) {
    return text.replace(/\.agent-kit(?![\w-])/g, KIT_STATE_DIR);
}
/** Instructions around the kit's block, such as where plans go, must point agents at the folder that exists. */
function withNewFolderName(text, record) {
    return text !== null && isBeforeRename(record) ? renameFolderIn(text) : text;
}
/**
 * Whether check.sh also stays at its old path: when an install from before 3.0 had it, and until someone deletes it.
 * Git hooks aren't shared, so each teammate's hook, and CI steps that people wrote, still run it there.
 */
function needsOldCheckScript(target, record) {
    if (target.mode !== "project")
        return false;
    if (isBeforeRename(record))
        return findEntry(record, CHECK_SCRIPT) !== undefined;
    return findEntry(record, OLD_CHECK_SCRIPT) !== undefined && readTargetFile(target, OLD_CHECK_SCRIPT) !== null;
}
/** Files in the kit's folder that the project writes itself: the folder's old name in them is replaced too. */
function renameInOwnFiles(target, planned) {
    return [HARNESS_CONF, ANTI_CHEAT_ALLOW, `${KIT_STATE_DIR}/verify.md`].flatMap((path) => {
        const before = readTargetFile(target, path);
        if (before === null || planned.some((a) => a.path === path))
            return [];
        const after = renameFolderIn(before);
        if (after === before)
            return [];
        return [fileAction({ path, kind: "UPDATE", componentIds: [], toolIds: [], before, after, userOwned: true, summary: `Yours; only the kit's folder name in it changes to ${KIT_STATE_DIR}/.` })];
    });
}
/** Files outside the kit's folder where people write its name themselves. */
const FILES_NAMING_THE_FOLDER = ["AGENTS.md", "CLAUDE.md", "README.md", "CONTRIBUTING.md", "CODEOWNERS", ".github/CODEOWNERS", "docs/CODEOWNERS", ".gitlab-ci.yml", ".husky/pre-commit", "lefthook.yml", ".pre-commit-config.yaml", ".aider.conf.yml", ".gitignore", "package.json"];
/** Names the project's files that still say .agent-kit/, which the installer leaves alone. CODEOWNERS and CI rules stop covering the folder otherwise. */
function oldNameNotes(target, actions) {
    if (target.mode !== "project")
        return [];
    // The project may be an untrusted clone: a symlinked or unreadable file is left out.
    const quietly = (read, fallback) => {
        try {
            return read();
        }
        catch {
            return fallback;
        }
    };
    const workflows = quietly(() => readdirSync(resolveInside(target.root, ".github/workflows")).map((name) => `.github/workflows/${name}`), []);
    // The kit's own scripts name the old folder on purpose; a file of the kit counts only when the user's version of it stays.
    const isKitScript = (a) => a.kind !== "CONFLICT" && (a.path.endsWith(".sh") || a.path === PRE_COMMIT_HOOK);
    const planned = new Map(actions.filter((a) => !isKitScript(a)).map((a) => [a.path, a.kind === "CONFLICT" ? (a.kept ?? a.before) : a.after]));
    const text = (file) => (planned.has(file) ? planned.get(file) : quietly(() => readTargetFile(target, file), null));
    const files = [...new Set([...FILES_NAMING_THE_FOLDER, ...workflows, ...planned.keys()])].filter((file) => text(file)?.includes(OLD_STATE_DIR));
    const notes = [];
    const isNamedIn = (file) => actions.some((a) => a.path === file && a.before?.includes(`${OLD_STATE_DIR}/`) && a.before.split("\n").some((line) => !line.startsWith("#") && line.includes(OLD_STATE_DIR)));
    if (isNamedIn(CHECKS_CONF) || isNamedIn(PROTECTED_LIST)) {
        notes.push(`Your check commands or protected files name ${OLD_STATE_DIR}. If this project runs the CI gate, the pull request with this update can't pass it yet: see "Updating to 3.0" in https://github.com/vishalguptax/dayonekit/blob/main/docs/ci-gate.md.`);
    }
    if (files.length === 0)
        return notes;
    return [...notes, `These files still name ${OLD_STATE_DIR}, and the installer doesn't change them. Replace it with ${KIT_STATE_DIR} yourself, first of all in CODEOWNERS and CI: ${files.join(", ")}.`];
}
function planFile(file, context) {
    switch (file.kind) {
        case "copy":
            return planCopy(file, context);
        case "json":
            return planJson(file, context);
        case "block":
            return file.isHub ? planHub(file, context) : planBlock(file, context);
    }
}
function planCopy(file, { target, record }) {
    const current = readTargetFile(target, file.path);
    const base = { path: file.path, componentIds: file.componentIds, toolIds: file.toolIds, before: current, after: file.content, executable: file.executable, userOwned: file.userOwned };
    if (current === null && file.userOwned)
        return fileAction({ ...base, kind: "CREATE", summary: `Create ${file.path}. It's yours: the installer never updates or removes it.` });
    if (current === null)
        return fileAction({ ...base, kind: "CREATE", summary: `Create ${file.path}.` });
    if (file.createOnly && isBeforeRename(record)) {
        const renamed = renameFolderIn(current);
        if (renamed !== current && !file.path.startsWith(".git/"))
            return fileAction({ ...base, after: renamed, kind: "UPDATE", summary: `Yours to edit; only the kit's folder name in it changes to ${KIT_STATE_DIR}/.` });
    }
    if (file.path === PRE_COMMIT_HOOK && current !== file.content && isKitHook(current) && findEntry(record, file.path)) {
        return fileAction({ ...base, kind: "UPDATE", summary: "The kit's own hook; it now runs the checks from the kit's new folder." });
    }
    if (file.createOnly)
        return fileAction({ ...base, after: current, kind: "SKIP", summary: "Yours to edit; the installer leaves it as it is." });
    if (current === file.content)
        return fileAction({ ...base, kind: "SKIP", summary: "Already identical to the kit's version." });
    const entry = findEntry(record, file.path);
    if (entry && hashText(current) === entry.installedHash) {
        return fileAction({ ...base, kind: "UPDATE", summary: "The kit's version changed and you haven't edited this file, so it will be updated." });
    }
    // A kept file must still find the folder: an edited check.sh would otherwise look for its commands in the old one and check nothing.
    const renamed = isBeforeRename(record) ? renameFolderIn(current) : current;
    return fileAction({ ...base, kind: "CONFLICT", summary: "Your file differs from the kit's version. Choose what to keep.", ...(renamed === current ? {} : { kept: renamed }) });
}
/**
 * Brings a JSON config to the desired kit entries: entries the kit added before but no longer wants are removed
 * (by identity), missing ones are added, and nothing of the user's is touched.
 */
function planJson(file, { target, record }) {
    const current = readTargetFile(target, file.path);
    const recorded = findEntry(record, file.path)?.jsonAdded;
    const stale = recorded ? staleAdded(recorded, file.additions) : null;
    const hasStale = stale !== null && !isEmptyAdded(stale);
    const base = current !== null && hasStale ? unmergeJson(current, stale, file.path) : current;
    const merged = mergeJson(base, file.additions, file.path, file.seed);
    const jsonState = recorded ? combineAdded(hasStale ? subtractAdded(recorded, stale) : recorded, merged.added) : merged.added;
    const fields = { path: file.path, componentIds: file.componentIds, toolIds: file.toolIds, before: current, after: merged.text, jsonState };
    if (current === null)
        return fileAction({ ...fields, kind: "CREATE", summary: `Create ${file.path} with the kit's entries.` });
    if (merged.text === current)
        return fileAction({ ...fields, kind: "SKIP", summary: "Already contains the kit's entries." });
    const removing = hasStale ? " Outdated kit entries are removed." : "";
    return fileAction({ ...fields, kind: "MERGE", summary: `Add the kit's entries.${removing} Nothing of yours is removed or changed.` });
}
/** A file where the kit owns one marked block (CLAUDE.md's import, ignore files). */
function planBlock(file, { target, record }) {
    const current = readTargetFile(target, file.path);
    const fields = { path: file.path, componentIds: file.componentIds, toolIds: file.toolIds, before: current, block: file.style };
    // A file holding exactly the block's lines (e.g. the pre-release installer's plain "@AGENTS.md" CLAUDE.md) is adopted: wrapped in markers.
    if (current !== null && !hasBlock(current, file.style) && current.trim() === file.content.trim()) {
        const after = upsertBlock(null, file.content, file.style).text;
        return fileAction({ ...fields, after, kind: "UPDATE", summary: `${file.path} already has exactly these lines; they get the kit's markers so updates and uninstall can find them.` });
    }
    const { text } = upsertBlock(withNewFolderName(current, record), file.content, file.style);
    if (text === current)
        return fileAction({ ...fields, after: text, kind: "SKIP", summary: "The kit's block is already up to date." });
    if (current === null)
        return fileAction({ ...fields, after: text, kind: "CREATE", summary: `Create ${file.path} with the kit's block.` });
    const summary = hasBlock(current, file.style) ? "Replace the kit's block with the current version." : "Append the kit's block to the end.";
    return fileAction({ ...fields, after: text, kind: "APPEND", summary });
}
/** The main instructions file: the kit's block, plus (once) the user's project section or the template to fill in. */
function planHub(file, { manifest, target, record, projectInfo, notes }) {
    const current = readTargetFile(target, file.path);
    const fields = { path: file.path, componentIds: file.componentIds, toolIds: file.toolIds, before: current, block: file.style };
    const section = target.mode === "project" && projectInfo ? renderProjectSection(projectInfo) : null;
    if (projectInfo && target.mode === "global")
        notes.push("Project info is only written for project installs, so it was left out of the global CLAUDE.md.");
    let base = withNewFolderName(current, record);
    let userContent = false;
    if (section && hasProjectSection(target)) {
        notes.push('This project already has a "## Project Overview" section, so your project info was not added. Edit that section directly.');
    }
    else if (section) {
        base = base === null ? section : insertBeforeBlock(base, section);
        userContent = true;
    }
    else if (current === null && target.mode === "project" && !hasProjectSection(target)) {
        base = projectTemplate(manifest, target);
    }
    const { text } = upsertBlock(base, file.content, file.style);
    if (text === current && !userContent)
        return fileAction({ ...fields, after: text, kind: "SKIP", summary: "The kit's block is already up to date." });
    const withInfo = userContent ? " Your project info goes above it." : "";
    if (current === null) {
        const summary = base === null ? `Create ${file.path} with the kit's block.` : `Create ${file.path} with a project section (stack and commands filled in where found), plus the kit's block.`;
        return fileAction({ ...fields, after: text, kind: "CREATE", summary: `${summary}${withInfo}`, userContent });
    }
    const summary = hasBlock(current, file.style) ? "Replace the kit's block with the current version." : `Append the kit's block to the end of ${file.path}.`;
    return fileAction({ ...fields, after: text, kind: "APPEND", summary: `${summary}${withInfo}`, userContent });
}
function projectTemplate(manifest, target) {
    const rulebook = manifest.components.flatMap((c) => c.artifacts).find((a) => a.kind === "rulebook");
    const template = rulebook?.kind === "rulebook" ? extractProjectTemplate(readKitFile(manifest, rulebook.source, target)) : null;
    if (template === null)
        return null;
    try {
        return prefillTemplate(template, suggestProjectInfo(target, detectStack(target.root)));
    }
    catch (error) {
        if (!(error instanceof PathSafetyError))
            throw error;
        return template; // A project file is a symlink, which isn't followed, so nothing is pre-filled.
    }
}
/** Where kit 1.0 and 1.1 had the feature skill write plans. */
const RETIRED_PLANS_DIR = "docs/plans";
const PLANS_PREFERENCE = /^\s*-\s*Plans:/im;
/** Plans from an earlier kit version in docs/plans/: say how to keep using that folder, unless the project already says where plans go. */
function plansFolderNotes(target, components, projectInfo) {
    if (target.mode !== "project" || !components.some((c) => c.id === "feature"))
        return [];
    // The project may be an untrusted clone: a symlinked or unreadable file just means "no".
    const quietly = (read, fallback) => {
        try {
            return read();
        }
        catch {
            return fallback;
        }
    };
    const hasPlans = quietly(() => readdirSync(resolveInside(target.root, RETIRED_PLANS_DIR)).some((name) => name.endsWith(".md")), false);
    if (!hasPlans)
        return [];
    const instructions = ["AGENTS.md", "CLAUDE.md"].map((file) => quietly(() => readTargetFile(target, file), null));
    if ([projectInfo?.workflow, projectInfo?.markdown, ...instructions].some((text) => PLANS_PREFERENCE.test(text ?? "")))
        return [];
    return [`Plans: you have plans in ${RETIRED_PLANS_DIR}/, but the feature skill now writes new ones to .dayonekit/plans/. To keep using ${RETIRED_PLANS_DIR}/, add "- Plans: ${RETIRED_PLANS_DIR}/" under Workflow Preferences in AGENTS.md.`];
}
/**
 * The harness hooks run .dayonekit/checks.conf automatically, like the pre-commit hook. When the project already
 * has one (a cloned repo may ship it), say so before the hook is first added, so the user reads it before applying.
 */
function projectChecksNotes(target, record, selected) {
    let existing;
    try {
        existing = readTargetFile(target, CHECKS_CONF);
    }
    catch {
        existing = null;
    }
    if (existing === null)
        return [];
    const when = { "stop-gate": "stops", "sense-hook": "edits a file" };
    return Object.entries(when)
        .filter(([id]) => selected.includes(id) && !record?.components.includes(id))
        .map(([id, event]) => `${id === "stop-gate" ? "Stop-gate" : "Continuous checks"}: this project already has ${CHECKS_CONF}, and the hook will run its commands every time the agent ${event}. Read it before you apply.`);
}
/** Profile warnings whose trigger file exists in the project (e.g. Zed would read another rules file first). */
function toolWarnings(target, tools) {
    return tools.flatMap((tool) => (tool.warnings ?? []).filter((w) => w.ifExists.some((rel) => existsSync(absolute(target, rel)))).map((w) => `${tool.name}: ${w.message}`));
}
/** Same-named skills or agents elsewhere that a selected tool would also see (or prefer). */
function collisionNotes(target, tools, components, homeDir) {
    const names = (kind) => components.flatMap((c) => c.artifacts.flatMap((a) => (a.kind === kind ? [a.name] : [])));
    return findCollisions({ projectDir: target.root, homeDir, tools, skillNames: names("skill"), agentNames: names("agent") }).map((c) => `${toolById(c.toolId).name} also sees your own "${c.name}" ${c.kind} at ${c.where}, next to the kit's. Rename or remove one so the tool doesn't pick the wrong one.`);
}
