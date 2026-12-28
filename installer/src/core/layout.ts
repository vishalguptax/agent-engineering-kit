import { renderAgent } from "../render/agent.js";
import { FORMAT_SCRIPT, formatHookAddition, formatHookSeed, NOTIFY_SCRIPT, type NotifyHookKind, notifyHookAdditions } from "../render/hooks.js";
import { RUN_SCRIPT, viaRunner } from "../render/hook-runner.js";
import { claudeImportBlock, geminiContextAddition } from "../render/instructions.js";
import { harnessHookSeed, SENSE_SCRIPT, senseHookAddition, STOP_GATE_SCRIPT, stopHookAddition } from "../render/harness-hooks.js";
import { secretGuardAddition, secretGuardIgnoreLines } from "../render/secret-guard.js";
import { codexSkillPolicy, isManualOnlySkill, renderSkill } from "../render/skill.js";
import { agentFileName, chooseLocations } from "../tools/locations.js";
import { TOOL_PROFILES, toolById, type HarnessHookFormat, type HarnessHookSpec, type ToolId, type ToolProfile } from "../tools/profiles.js";
import { ANTI_CHEAT_SCRIPT, CHECK_SCRIPT, CHECKS_CONF, OLD_CHECK_SCRIPT, PRE_COMMIT_HOOK, PRE_COMMIT_SCRIPT, PROTECTED_LIST, PROTECTED_TEMPLATE, renderChecksConf, type HookPlacement } from "./checks.js";
import { HARNESS_CONF, PROFILE_READERS, renderHarnessConf, type HarnessAnswers } from "./harness.js";
import type { ArrayAddition, JsonObject } from "./json-merge.js";
import { readKitFile } from "./kit.js";
import { HOOK_RUNNER_SOURCE, type Component, type Manifest } from "./manifest.js";
import type { CommentStyle } from "./text-block.js";
import { KIT_STATE_DIR, OLD_STATE_DIR, type Target } from "./target.js";

/** The kit's reference files live in its own folder, so a project's docs/ stays the project's. */
export const RULEBOOK_PATH = `${KIT_STATE_DIR}/RULES.md`;
export const PLAN_TEMPLATE_PATH = `${KIT_STATE_DIR}/plan-template.md`;
export const AGENT_REFERENCE_DIR = `${KIT_STATE_DIR}/agents`;
/** Keeps the installer's backups (copies of the project's own files) out of git, though .dayonekit/ is committed. */
export const KIT_GITIGNORE = `${KIT_STATE_DIR}/.gitignore`;
/** Where kit 1.0 and 1.1 put those reference files. */
const RETIRED_REFERENCE_DIR = "docs/agent-engineering";
const GEMINI_SETTINGS = ".gemini/settings.json";

interface DesiredBase {
  path: string;
  componentIds: string[];
  /** The selected tools that read this file. */
  toolIds: ToolId[];
}

/** One file as the kit wants it after the install. */
export type DesiredFile =
  | (DesiredBase & {
      kind: "copy";
      content: string;
      /** Written once, then the user's to edit: an existing file is never updated or flagged as a conflict. */
      createOnly?: boolean;
      /** The user's from the start (the pre-filled Harness Profile): not recorded, so never updated or removed. */
      userOwned?: boolean;
      executable?: boolean;
    })
  | (DesiredBase & { kind: "json"; additions: ArrayAddition[]; seed: JsonObject })
  | (DesiredBase & {
      kind: "block";
      content: string;
      style: CommentStyle;
      /** The main instructions file (AGENTS.md, or CLAUDE.md globally): may also carry the user's project section. */
      isHub: boolean;
    });

export interface LayoutInput {
  manifest: Manifest;
  target: Target;
  components: Component[];
  tools: ToolProfile[];
  /** The check commands the user confirmed (checks component). */
  checks?: string;
  /** Whether a pre-commit hook may be written (checks component). */
  hookPlacement?: HookPlacement;
  /** Answers from the optional Harness Profile step, pre-filled into .dayonekit/harness.conf. */
  harness?: HarnessAnswers;
  /** Hook entries call run.sh instead of node, for computers without Node. */
  useRunner?: boolean;
}

export interface Layout {
  files: DesiredFile[];
  /** Things the selected tools can't get from the repo, and how to set them up instead. */
  notes: string[];
}

/** A global install's root is ~/.claude itself (Claude Code only), so Claude's own folders lose their prefix there. */
function inTarget(target: Target, rel: string): string {
  return target.mode === "global" ? rel.replace(/^\.claude\//, "") : rel;
}

/** Every file the selected components need for the selected tools, rendered in each tool's format. */
export function desiredLayout({ manifest, target, components, tools, checks = "", hookPlacement, harness, useRunner = false }: LayoutInput): Layout {
  const files = new Map<string, DesiredFile>();
  const notes: string[] = [];
  const allToolIds = tools.map((t) => t.id);
  const isGlobal = target.mode === "global";
  const add = (desired: DesiredFile) => {
    const file = { ...desired, path: inTarget(target, desired.path) };
    files.set(file.path, mergeDesired(files.get(file.path), file));
  };
  const copy = (path: string, content: string, componentId: string, toolIds: ToolId[] = allToolIds) =>
    add({ kind: "copy", path, content, componentIds: [componentId], toolIds });
  const kitText = (source: string) => readKitFile(manifest, source, target);
  const addHook = (file: string, addition: ArrayAddition, seed: JsonObject, componentId: string, tool: ToolId) => {
    add({ kind: "json", path: file, additions: [useRunner ? viaRunner(addition) : addition], seed, componentIds: [componentId], toolIds: [tool] });
    if (useRunner) copy(RUN_SCRIPT, kitText(HOOK_RUNNER_SOURCE), componentId, [tool]);
  };
  const note = (tool: ToolProfile, text: string) => notes.push(`${tool.name}: ${text}`);

  const skillLocations = chooseLocations(tools, "skills");
  const agentLocations = chooseLocations(tools, "agents");
  const readers = (dir: string, kind: "skills" | "agents") =>
    tools
      .filter((t) => (kind === "skills" ? t.skills?.reads.includes(dir) : t.agents && "reads" in t.agents && t.agents.reads.some((l) => l.dir === dir)))
      .map((t) => t.id);

  // Claude Code runs an event's hooks in parallel, so with both selected one entry formats, then checks (sense.mjs --format).
  const selectedKinds = new Set(components.flatMap((c) => c.artifacts.map((a) => a.kind)));
  const formatsInSense = (tool: ToolProfile) =>
    !isGlobal && selectedKinds.has("sense-hook") && selectedKinds.has("format-hook") && tool.formatHook?.kind === "claude-settings" && tool.senseHook.kind === "claude-settings";

  for (const component of components) {
    for (const artifact of component.artifacts) {
      switch (artifact.kind) {
        case "rulebook":
          copy(RULEBOOK_PATH, kitText(artifact.source), component.id);
          break;
        case "template":
          copy(PLAN_TEMPLATE_PATH, kitText(artifact.source), component.id);
          break;
        case "instructions": {
          const block = kitText(artifact.source);
          if (isGlobal) {
            add({ kind: "block", path: "CLAUDE.md", content: block, style: "html", isHub: true, componentIds: [component.id], toolIds: allToolIds });
            break;
          }
          add({ kind: "block", path: "AGENTS.md", content: block, style: "html", isHub: true, componentIds: [component.id], toolIds: allToolIds });
          for (const tool of tools) {
            const spec = tool.instructions;
            if (spec.kind === "claude-import") {
              add({ kind: "block", path: "CLAUDE.md", content: claudeImportBlock(), style: "html", isHub: false, componentIds: [component.id], toolIds: [tool.id] });
            } else if (spec.kind === "gemini-context") {
              const addition = geminiContextAddition();
              add({ kind: "json", path: GEMINI_SETTINGS, additions: [addition], seed: {}, componentIds: [component.id], toolIds: [tool.id] });
            } else if (spec.kind === "note") {
              note(tool, spec.note);
            }
          }
          break;
        }
        case "skill": {
          const source = kitText(`skills/${artifact.name}/SKILL.md`);
          const manualOnly = isManualOnlySkill(source, artifact.name);
          for (const location of skillLocations.chosen) {
            const skillReaders = readers(location.dir, "skills");
            copy(`${location.dir}/${artifact.name}/SKILL.md`, renderSkill(source, artifact.name), component.id, skillReaders);
            if (manualOnly && skillReaders.includes("codex")) copy(codexPolicyPath(location.dir, artifact.name), codexSkillPolicy(), component.id, ["codex"]);
          }
          break;
        }
        case "agent": {
          const source = kitText(`agents/${artifact.name}.md`);
          copy(`${AGENT_REFERENCE_DIR}/${artifact.name}.md`, source, component.id);
          for (const location of agentLocations.chosen) {
            const format = location.format!;
            copy(`${location.dir}/${agentFileName(artifact.name, format)}`, renderAgent(source, format), component.id, readers(location.dir, "agents"));
          }
          break;
        }
        case "format-hook": {
          const hooked = tools.flatMap((tool) => {
            const spec = tool.formatHook;
            if (spec?.kind === "note") note(tool, spec.note);
            return spec && spec.kind !== "note" ? [{ tool, spec }] : [];
          });
          if (hooked.length === 0) break;
          copy(FORMAT_SCRIPT, kitText(artifact.source), component.id, hooked.map(({ tool }) => tool.id));
          for (const { tool, spec } of hooked) {
            if (formatsInSense(tool)) continue;
            addHook(spec.file, formatHookAddition(spec.kind, target.mode), formatHookSeed(spec.kind), component.id, tool.id);
          }
          break;
        }
        case "checks": {
          if (isGlobal) {
            notes.push("Pre-commit checks are per project, so they were left out of the global install.");
            break;
          }
          copy(CHECK_SCRIPT, kitText(artifact.source), component.id);
          add({ kind: "copy", path: CHECKS_CONF, content: renderChecksConf(checks), createOnly: true, componentIds: [component.id], toolIds: allToolIds });
          add({ kind: "copy", path: PROTECTED_LIST, content: PROTECTED_TEMPLATE, createOnly: true, componentIds: [component.id], toolIds: allToolIds });
          if (hookPlacement?.kind === "write") {
            add({ kind: "copy", path: PRE_COMMIT_HOOK, content: PRE_COMMIT_SCRIPT, createOnly: true, executable: true, componentIds: [component.id], toolIds: allToolIds });
          } else if (hookPlacement?.kind === "manual") {
            notes.push(`Checks: ${hookPlacement.reason}, so the installer didn't touch your git hooks. Add this line to your pre-commit hook: ${hookPlacement.line}`);
          } else {
            notes.push(`Checks: this folder is not a git repository, so there's no pre-commit hook. Run them with: sh ${CHECK_SCRIPT}`);
          }
          break;
        }
        case "stop-gate": {
          if (isGlobal) {
            notes.push("Stop-gate is per project (it runs the project's checks), so it was left out of the global install.");
            break;
          }
          const hooked = harnessTools(tools, "stopHook", note);
          if (hooked.length === 0) break;
          copy(STOP_GATE_SCRIPT, kitText(artifact.source), component.id, hooked.map(({ tool }) => tool.id));
          for (const { tool, spec } of hooked) {
            addHook(spec.file, stopHookAddition(spec.kind), harnessHookSeed(spec.kind), component.id, tool.id);
          }
          break;
        }
        case "sense-hook": {
          if (isGlobal) {
            notes.push("Sense-hook is per project (it runs the project's checks), so it was left out of the global install.");
            break;
          }
          const hooked = harnessTools(tools, "senseHook", note);
          if (hooked.length === 0) break;
          copy(SENSE_SCRIPT, kitText(artifact.source), component.id, hooked.map(({ tool }) => tool.id));
          for (const { tool, spec } of hooked) {
            addHook(spec.file, senseHookAddition(spec.kind, formatsInSense(tool)), harnessHookSeed(spec.kind), component.id, tool.id);
          }
          break;
        }
        case "notify": {
          const hooked = tools.flatMap((tool) => {
            const spec = tool.notifyHook;
            if (!spec || spec.kind === "note") note(tool, spec?.note ?? "the kit has no notification hook for it; look for notifications in its own settings.");
            return spec && spec.kind !== "note" ? [{ tool, spec }] : [];
          });
          if (hooked.length === 0) break;
          copy(NOTIFY_SCRIPT, kitText(artifact.source), component.id, hooked.map(({ tool }) => tool.id));
          for (const { tool, spec } of hooked) {
            for (const addition of notifyHookAdditions(spec.kind, target.mode)) addHook(spec.file, addition, spec.kind === "copilot-hooks" ? harnessHookSeed(spec.kind) : {}, component.id, tool.id);
          }
          break;
        }
        case "review-policy": {
          if (isGlobal) {
            notes.push("The review policy is per project (code reviewers read it from the repository), so it was left out of the global install.");
            break;
          }
          const byFile = new Map<string, ToolId[]>();
          for (const tool of tools) if (tool.reviewFile) byFile.set(tool.reviewFile, [...(byFile.get(tool.reviewFile) ?? []), tool.id]);
          if (byFile.size === 0) notes.push("Review policy: none of the selected tools' code reviewers reads a review file, so nothing was written.");
          for (const [file, toolIds] of byFile) {
            add({ kind: "block", path: file, content: kitText(artifact.source), style: "html", isHub: false, componentIds: [component.id], toolIds });
          }
          break;
        }
        case "anti-cheat":
          if (isGlobal) {
            notes.push("Anti-cheat checks are per project, so they were left out of the global install.");
            break;
          }
          copy(ANTI_CHEAT_SCRIPT, kitText(artifact.source), component.id);
          break;
        case "secret-guard":
          for (const tool of tools) {
            const spec = tool.secretGuard;
            if (!spec) continue;
            if (spec.kind === "note") {
              note(tool, spec.note);
            } else if (spec.kind === "claude-settings") {
              add({ kind: "json", path: spec.file, additions: [secretGuardAddition()], seed: {}, componentIds: [component.id], toolIds: [tool.id] });
            } else {
              add({ kind: "block", path: spec.file, content: secretGuardIgnoreLines(), style: "hash", isHub: false, componentIds: [component.id], toolIds: [tool.id] });
              if (spec.note) note(tool, spec.note);
            }
          }
          break;
      }
    }
  }

  const profileReader = components.find((c) => PROFILE_READERS.includes(c.id));
  if (harness && profileReader && isGlobal) {
    notes.push("The Harness Profile is per project, so it was left out of the global install.");
  } else if (harness && profileReader) {
    add({ kind: "copy", path: HARNESS_CONF, content: renderHarnessConf(harness), createOnly: true, userOwned: true, componentIds: [profileReader.id], toolIds: allToolIds });
  }

  if (!isGlobal && files.size > 0) {
    add({ kind: "copy", path: KIT_GITIGNORE, content: "backup/\n", createOnly: true, componentIds: components.map((c) => c.id), toolIds: allToolIds });
  }

  const installsKind = (kind: "skill" | "agent") => components.some((c) => c.artifacts.some((a) => a.kind === kind));
  if (!isGlobal) {
    for (const [kind, choice] of [["skill", skillLocations], ["agent", agentLocations]] as const) {
      if (!installsKind(kind)) continue;
      for (const { toolId, dirs } of choice.duplicates) {
        note(toolById(toolId), `reads both ${dirs.join(" and ")}, which your other tools need, so it will list each kit ${kind} twice (identical copies).`);
      }
    }
  }
  return { files: [...files.values()], notes };
}

const NO_HARNESS_HOOK = {
  stopHook: "no hook can keep the agent from finishing here, so the verify skill and the pre-commit checks are the fallback.",
  senseHook: "no hook can send feedback after an edit here, so the verify skill and the pre-commit checks run the [fast] checks.",
};

/** The selected tools that take this harness hook from the repo; notes for the others. */
function harnessTools(tools: ToolProfile[], key: "stopHook" | "senseHook", note: (tool: ToolProfile, text: string) => void) {
  return tools.flatMap((tool) => {
    const spec: HarnessHookSpec = tool[key];
    if (spec.kind === "note" || spec.kind === "none") {
      note(tool, spec.kind === "note" ? spec.note : NO_HARNESS_HOOK[key]);
      return [];
    }
    if (spec.note) note(tool, spec.note);
    return [{ tool, spec }];
  });
}

/** Two artifacts that want the same file must agree; JSON additions combine. */
function mergeDesired(existing: DesiredFile | undefined, next: DesiredFile): DesiredFile {
  if (!existing) return next;
  const componentIds = [...new Set([...existing.componentIds, ...next.componentIds])];
  const toolIds = [...new Set([...existing.toolIds, ...next.toolIds])];
  if (existing.kind === "json" && next.kind === "json") {
    return { ...existing, additions: [...existing.additions, ...next.additions], componentIds, toolIds };
  }
  if (existing.kind === next.kind && "content" in existing && "content" in next && existing.content === next.content) {
    return { ...existing, componentIds, toolIds };
  }
  throw new Error(`The kit wants two different versions of ${next.path}. This is a bug in the kit; please report it.`);
}

/** Format hooks earlier kit versions wrote and the current profiles no longer do: still the kit's in install records. */
const RETIRED_FORMAT_HOOKS = [{ kind: "devin-hooks", file: ".devin/hooks.json" }] as const;

/** Hook commands the pre-release installer added to Claude's settings, so their entries are still recognised as the kit's. */
const VERSION_1_HOOK_COMMANDS = { project: '"$CLAUDE_PROJECT_DIR"/.claude/hooks/format.sh', global: '"$HOME"/.claude/hooks/format.sh' };

/** Every JSON entry any kit version writes in this mode: what an install record may claim the kit added. */
export function knownJsonAdditions(target: Target): ArrayAddition[] {
  const hookKinds = new Set([
    ...TOOL_PROFILES.flatMap((tool) => (tool.formatHook && tool.formatHook.kind !== "note" ? [tool.formatHook.kind] : [])),
    ...RETIRED_FORMAT_HOOKS.map((hook) => hook.kind),
  ]);
  const formatsOf = (key: "stopHook" | "senseHook") =>
    new Set(TOOL_PROFILES.flatMap((tool) => (tool[key].kind !== "note" && tool[key].kind !== "none" ? [tool[key].kind as HarnessHookFormat] : [])));
  const harness =
    target.mode === "project"
      ? [
          ...[...formatsOf("stopHook")].map((format) => stopHookAddition(format)),
          ...[...formatsOf("senseHook")].flatMap((format) => [senseHookAddition(format), senseHookAddition(format, true)]),
        ]
      : [];
  const notifyKinds: NotifyHookKind[] = target.mode === "global" ? ["claude-settings"] : ["claude-settings", "copilot-hooks"];
  const notify = notifyKinds.flatMap((kind) => notifyHookAdditions(kind, target.mode));
  const current = [...harness, ...notify, ...[...hookKinds].map((kind) => formatHookAddition(kind, target.mode))];
  const hooks = [...current, ...current.map(viaRunner)];
  return [
    ...hooks,
    ...hooks.map(asBefore3),
    secretGuardAddition(),
    geminiContextAddition(),
    { path: ["hooks", "PostToolUse"], items: [{ hooks: [{ type: "command", command: VERSION_1_HOOK_COMMANDS[target.mode] }] }], identity: "hooks.*.command" },
  ];
}

/** A hook entry as kits before 3.0 wrote it, under the folder's and the hooks' old names. */
function asBefore3(addition: ArrayAddition): ArrayAddition {
  return JSON.parse(JSON.stringify(addition).replaceAll(`${KIT_STATE_DIR}/`, `${OLD_STATE_DIR}/`).replaceAll('"dayonekit-', '"agent-kit-')) as ArrayAddition;
}

function agentNames(manifest: Manifest): string[] {
  return manifest.components.flatMap((c) => c.artifacts.flatMap((a) => (a.kind === "agent" ? [a.name] : [])));
}

/** Codex's manual-only switch for a skill, beside its SKILL.md. */
function codexPolicyPath(skillsDir: string, name: string): string {
  return `${skillsDir}/${name}/agents/openai.yaml`;
}

/** The reference files at their kit 1.0/1.1 paths: still valid in install records, so Update can remove them. */
export function retiredReferencePaths(manifest: Manifest): string[] {
  return [`${RETIRED_REFERENCE_DIR}/RULES.md`, `${RETIRED_REFERENCE_DIR}/plan-template.md`, ...agentNames(manifest).map((name) => `${RETIRED_REFERENCE_DIR}/agents/${name}.md`)];
}

/** Every path the installer could ever write in this target, for any tool and component (validates untrusted records). */
export function installablePaths(manifest: Manifest, target: Target): Set<string> {
  const tools = target.mode === "global" ? [toolById("claude-code")] : TOOL_PROFILES;
  const skillNames = [...manifest.components.flatMap((c) => c.artifacts.flatMap((a) => (a.kind === "skill" ? [a.name] : []))), ...manifest.retiredSkills];
  const agents = agentNames(manifest);
  const paths = new Set<string>([RULEBOOK_PATH, PLAN_TEMPLATE_PATH, "AGENTS.md", "CLAUDE.md", GEMINI_SETTINGS, FORMAT_SCRIPT, CHECK_SCRIPT, CHECKS_CONF, PROTECTED_LIST, ANTI_CHEAT_SCRIPT, STOP_GATE_SCRIPT, SENSE_SCRIPT, NOTIFY_SCRIPT, RUN_SCRIPT]);
  for (const name of agents) paths.add(`${AGENT_REFERENCE_DIR}/${name}.md`);
  for (const tool of tools) {
    for (const dir of tool.skills?.reads ?? []) {
      for (const name of skillNames) {
        paths.add(inTarget(target, `${dir}/${name}/SKILL.md`));
        if (tool.id === "codex") paths.add(inTarget(target, codexPolicyPath(dir, name)));
      }
    }
    if (tool.agents && "reads" in tool.agents) {
      for (const location of tool.agents.reads) for (const name of agents) paths.add(inTarget(target, `${location.dir}/${agentFileName(name, location.format)}`));
    }
    for (const spec of [tool.formatHook, tool.secretGuard, tool.senseHook, tool.stopHook, tool.notifyHook]) if (spec && "file" in spec) paths.add(inTarget(target, spec.file));
    if (tool.reviewFile && target.mode === "project") paths.add(tool.reviewFile);
  }
  if (target.mode === "project") for (const hook of RETIRED_FORMAT_HOOKS) paths.add(hook.file);
  for (const p of [...paths]) paths.add(`${p}.kit-new`);
  // The git hook and the backup ignore file are only ever created (never modified), so they have no .kit-new twin;
  // see record validation.
  if (target.mode === "project") paths.add(PRE_COMMIT_HOOK).add(KIT_GITIGNORE).add(OLD_CHECK_SCRIPT);
  return paths;
}
