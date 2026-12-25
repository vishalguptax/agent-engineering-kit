import os from "node:os";
import path from "node:path";
import { applyPlan } from "./core/apply.js";
import { CHECKS_CONF, hasCommands } from "./core/checks.js";
import { HARNESS_SETTINGS, harnessAnswers, PROFILE_READERS, type HarnessAnswers, type HarnessSetting } from "./core/harness.js";
import { CATEGORIES, type Manifest } from "./core/manifest.js";
import { findParentInstall, planPackage } from "./core/package-install.js";
import { hasChanges, planInstall, type ConflictChoice, type Plan } from "./core/plan.js";
import { hasProjectSection, suggestProjectInfo, type ProjectInfo } from "./core/project-info.js";
import { blockersFor, presetSelection, resolveSelection, suggestedComponents } from "./core/resolve.js";
import { scan, type ScanResult } from "./core/scan.js";
import { suggestChecks } from "./core/suggest-checks.js";
import { globalTarget, projectTarget, readTargetFile, type Target } from "./core/target.js";
import { planUninstall } from "./core/uninstall.js";
import { describePackages, describePlan, describeResult, describeScan, InputEndedError } from "./terminal.js";
import { CAPABILITY_LABELS, capabilitiesOf, type ToolCapabilities } from "./tools/capabilities.js";
import { defaultTools, type DetectOptions } from "./tools/detect.js";
import { TOOL_PROFILES, type ToolId } from "./tools/profiles.js";
import { CancelledError, createUI, type UI } from "./ui.js";

export interface WizardOptions {
  input: NodeJS.ReadableStream;
  output: NodeJS.WritableStream;
  /** Relative folder paths are resolved against this. */
  cwd?: string;
  homeDir?: string;
  /** For tests: the environment that decides colour and the interactive renderer (defaults to process.env). */
  env?: NodeJS.ProcessEnv;
  /** For tests: where to look for AI tools on this computer. */
  machine?: DetectOptions;
}

type Flow = "install" | "update" | "uninstall";
type Env = { cwd: string; homeDir: string; machine?: DetectOptions };

const PROJECT_FIELDS: [key: keyof ProjectInfo, label: string, isMultiline: boolean][] = [
  ["overview", "What does this project do? (one or two lines)", false],
  ["stack", "Tech stack", false],
  ["commands", "Commands (install, run, test, lint, build)", true],
  ["keyDirs", "Key folders and what lives in them", true],
  ["conventions", "Conventions the agent should copy (naming, errors, testing, …)", true],
  ["doDont", "Do / Don't (hard rules, lessons learned)", true],
  ["workflow", "Workflow preferences: where plans go, test policy, commit style, when to ask first (blank keeps the kit's defaults)", true],
  ["notes", "Anything else the agent should know (domain terms, gotchas, links)", true],
];

const CONFLICT_CHOICES: ConflictChoice[] = ["keep", "kit", "kit-new"];

/** The guided installer: every choice, step by step (`--terminal`, or Customize in the quick setup). */
export async function runWizard(manifest: Manifest, options: WizardOptions): Promise<number> {
  return withUI(options, (ui, env) => guide(manifest, ui, env));
}

/**
 * The default setup: what was found in the current folder, the Recommended plan in one line, and one choice.
 * Customize hands over to the guided installer; the home folder or a folder that can't be scanned goes straight there.
 */
export async function runSetup(manifest: Manifest, options: WizardOptions): Promise<number> {
  return withUI(options, (ui, env) => quick(manifest, ui, env));
}

async function withUI(options: WizardOptions, run: (ui: UI, env: Env) => Promise<number>): Promise<number> {
  const ui = createUI(options.input, options.output, options.env);
  try {
    return await run(ui, { cwd: options.cwd ?? process.cwd(), homeDir: options.homeDir ?? os.homedir(), machine: options.machine });
  } catch (error) {
    if (!(error instanceof InputEndedError || error instanceof CancelledError)) throw error;
    ui.log(["", error.message]);
    return 1;
  } finally {
    ui.close();
  }
}

/** A path for display: "~/code/app" under the home folder. */
function shortPath(folder: string, homeDir: string): string {
  const relative = path.relative(homeDir, folder);
  return relative && !relative.startsWith("..") && !path.isAbsolute(relative) ? `~${path.sep}${relative}` : folder;
}

async function quick(manifest: Manifest, ui: UI, env: Env): Promise<number> {
  const target = projectTarget(env.cwd);
  const scanned = scan(manifest, target, env.homeDir, env.machine);
  if (scanned.recordProblem && !scanned.folderProblem) {
    ui.warn(scanned.recordProblem);
    return 1;
  }
  if (path.resolve(env.cwd) === path.resolve(env.homeDir) || scanned.folderProblem) return guide(manifest, ui, env);

  ui.intro(manifest.kitVersion);
  let tools = defaultTools("project", target.root, scanned.record?.tools);
  const toolNames = tools.includes("generic") && tools.length === 1 ? "none found (installing for any tool that reads AGENTS.md)" : toolList(tools);
  const suggested = suggestChecks(target);
  const checks = [...new Set(suggested.split("\n").filter((line) => line !== "" && !line.startsWith("[")).map((line) => line.split(":")[0]))];
  ui.section(`Found in ${shortPath(target.root, env.homeDir)}`, [
    `Tools found:  ${toolNames}`,
    `Stack:        ${scanned.stack.length > 0 ? scanned.stack.join(", ") : "not detected"}`,
    ...describePackages(scanned).map((line, index) => `${index === 0 ? "Packages:" : "         "}     ${line}`),
    `Checks:       ${checks.length > 0 ? `${checks.join(", ")} (from your project's files)` : "none found"}`,
  ]);
  ui.log([""]);

  if (scanned.record) {
    ui.log([`The kit is already installed here (${scanned.record.kitVersion}).`]);
    const action = await ui.select("What next?", [
      { label: "Update", hint: "(Enter)" },
      { label: "Customize…", hint: "(add or remove parts or tools)" },
      { label: "Uninstall" },
      { label: "Cancel" },
    ]);
    if (action === 1) return guide(manifest, ui, env, true);
    if (action === 3) return cancelled(ui);
    if (action === 2) return applyQuick(manifest, ui, planUninstall(manifest, target), scanned, true);
    const added = scanned.tools.inProject.filter((id) => !tools.includes(id));
    if (added.length > 0 && (await ui.confirm(`Also install for ${toolList(added)}, which this project now uses?`, true))) tools = [...tools, ...added];
    const checks = scanned.record.components.includes("checks") ? await offerChecks(ui, target, suggested) : undefined;
    return applyQuick(manifest, ui, planInstall({ manifest, target, selected: scanned.record.components, tools, checks, homeDir: env.homeDir }), scanned, false);
  }

  const parent = findParentInstall(manifest, target);
  if (parent) {
    ui.log([`The kit is already installed for the whole repository, in ${shortPath(parent.root, env.homeDir)}. Its rules apply here too.`]);
    const action = await ui.select("What next?", [
      { label: "Describe this package for the agent", hint: "(Enter; adds its own AGENTS.md section, no second copy of the rules)" },
      { label: "Install a separate kit here", hint: "(for a package with its own rules and checks)" },
      { label: "Cancel" },
    ]);
    if (action === 2) return cancelled(ui);
    if (action === 0) {
      const plan = planPackage(target, parent);
      ui.log([...plan.notes, ""]);
      return applyQuick(manifest, ui, plan, scanned, false);
    }
  }

  const { onMachine } = scanned.tools;
  if (tools.length === 1 && tools[0] === "generic" && onMachine.length > 0) {
    const choice = await ui.select("No AI tool is set up in this project yet. Install the kit for:", [
      { label: toolList(onMachine), hint: "(Enter; found on this computer)" },
      { label: "Any tool that reads AGENTS.md" },
    ]);
    if (choice === 0) tools = onMachine;
  }

  const selected = presetSelection(manifest, "recommended", suggestedComponents(manifest, scanned));
  const plan = planInstall({ manifest, target, selected, tools, homeDir: env.homeDir });
  const count = (...kinds: string[]) => plan.actions.filter((a) => kinds.includes(a.kind)).length;
  const conflicts = count("CONFLICT");
  ui.section("Will install the Recommended set:", [
    summarizeSelection(manifest, selected),
    `→ ${count("CREATE")} file(s) created, ${count("MERGE", "APPEND", "UPDATE")} merged or updated, nothing of yours overwritten`,
    ...(conflicts > 0 ? [`${conflicts === 1 ? "1 file differs" : `${conflicts} files differ`} from the kit's version and ${conflicts === 1 ? "is" : "are"} kept (Customize to decide)`] : []),
  ]);
  ui.log([""]);
  const action = await ui.select("What next?", [
    { label: "Install", hint: "(Enter)" },
    { label: "Customize…", hint: "(pick parts, tools, the Harness Profile)" },
    { label: "Show the changes first" },
    { label: "Cancel" },
  ]);
  if (action === 1) return guide(manifest, ui, env, true);
  if (action === 3) return cancelled(ui);
  if (action === 2) {
    ui.log(describePlan(plan, (p) => (plan.actions.find((a) => a.path === p)?.kind === "CONFLICT" ? " [keep]" : "")));
    if (!(await ui.confirm("Install these changes?", true))) return cancelled(ui);
  }
  return applyQuick(manifest, ui, plan, scanned, false);
}

function toolList(ids: ToolId[]): string {
  return ids.map((id) => TOOL_PROFILES.find((t) => t.id === id)!.name).join(", ");
}

/** On Update, when checks.conf has no commands: the ones found in the project now, if the user wants them. */
async function offerChecks(ui: UI, target: Target, suggested: string): Promise<string | undefined> {
  const conf = readTargetFile(target, CHECKS_CONF);
  if (suggested === "" || conf === null || hasCommands(conf)) return undefined;
  ui.log([`${CHECKS_CONF} has no commands, so nothing is checked. Found in this project:`, ...suggested.trimEnd().split("\n").map((line) => `    ${line}`)]);
  return (await ui.confirm("Add them?", true)) ? suggested : undefined;
}

/** "Engineering rules, Agent instructions (AGENTS.md), 7 agents, 6 skills, Auto-format hook, Secret guard". */
function summarizeSelection(manifest: Manifest, selected: string[]): string {
  const chosen = manifest.components.filter((c) => selected.includes(c.id));
  const counted: Record<string, string> = { Agents: "agent", "Workflows/Skills": "skill" };
  return CATEGORIES.flatMap((category) => {
    const members = chosen.filter((c) => c.category === category);
    if (members.length === 0) return [];
    const noun = counted[category];
    return noun ? [`${members.length} ${noun}${members.length === 1 ? "" : "s"}`] : members.map((c) => c.name);
  }).join(", ");
}

function applyQuick(manifest: Manifest, ui: UI, plan: Plan, scanned: ScanResult, isUninstall: boolean): number {
  if (plan.blockers.length > 0) {
    ui.log(["", "Can't continue until this is fixed:", ...plan.blockers.map((b) => `  - ${b}`)]);
    return 1;
  }
  if (!hasChanges(plan, () => true)) {
    ui.log(["Nothing to change: everything is already in place."]);
    return 0;
  }
  ui.outro(isUninstall ? "Uninstalled" : "Installed", describeResult(applyPlan({ manifest, plan }), scanned, plan, isUninstall));
  return 0;
}

function cancelled(ui: UI): number {
  ui.log(["Cancelled. Nothing was written."]);
  return 1;
}

/** The guided steps; `resumed` when the quick setup already showed the header. */
async function guide(manifest: Manifest, ui: UI, env: Env, resumed = false): Promise<number> {
  if (!resumed) {
    ui.intro(manifest.kitVersion);
    ui.log(["Every change is shown before anything is written, and nothing of yours is overwritten without asking.", ""]);
  }
  const choose = (question: string, labels: string[]) => ui.select(question, labels.map((label) => ({ label })));

  const isGlobal = (await choose("Where should the kit go?", ["A project folder", "Global: ~/.claude, or $CLAUDE_CONFIG_DIR when set (applies to all your projects)"])) === 1;
  const { target, scanned } = isGlobal ? withScan(manifest, globalTarget(env.homeDir), env) : await askProject(manifest, ui, env);
  if (scanned.folderProblem) {
    ui.warn(scanned.folderProblem);
    return 1;
  }
  if (scanned.recordProblem) {
    ui.warn(scanned.recordProblem);
    return 1;
  }
  ui.log(["", ...describeScan(scanned), ""]);

  let flow: Flow = "install";
  if (scanned.record) {
    const action = await choose("The kit is already installed here. What would you like to do?", ["Update to the current kit", "Add or remove components or tools", "Uninstall", "Quit"]);
    if (action === 3) return 0;
    flow = action === 0 ? "update" : action === 2 ? "uninstall" : "install";
  }

  let plan: Plan;
  if (flow === "uninstall") {
    plan = planUninstall(manifest, target);
  } else {
    let tools = defaultTools(target.mode, target.root, scanned.record?.tools);
    if (flow === "install" && target.mode === "project") tools = await pickTools(ui, tools, scanned);
    let start: string[];
    if (scanned.record) {
      start = scanned.record.components;
    } else {
      const presets = Object.keys(manifest.presets);
      const preset = await choose("Start from a preset:", presets.map((name) => presetLabel(manifest, name)));
      start = presetSelection(manifest, presets[preset], suggestedComponents(manifest, scanned));
    }
    const selected = flow === "update" ? start : await pickComponents(manifest, ui, start);
    const isProjectInstall = flow === "install" && target.mode === "project";
    const projectInfo = isProjectInstall && selected.includes("instructions") ? await askProjectInfo(ui, target, scanned) : undefined;
    const checks = isProjectInstall && selected.includes("checks") ? await askChecks(ui, target) : undefined;
    const harness = isProjectInstall && selected.some((id) => PROFILE_READERS.includes(id)) ? await askHarness(ui) : undefined;
    plan = planInstall({ manifest, target, selected, tools, projectInfo, checks, harness, homeDir: env.homeDir });
  }

  ui.log(describePlan(plan));
  if (plan.blockers.length > 0) {
    ui.log(["", "Can't continue until this is fixed:", ...plan.blockers.map((b) => `  - ${b}`)]);
    return 1;
  }
  const resolutions: Record<string, ConflictChoice> = {};
  for (const action of plan.actions.filter((a) => a.kind === "CONFLICT")) {
    const name = path.posix.basename(action.path);
    const choice = await ui.select(
      `${action.path} differs from the kit's version`,
      [{ label: "(k)eep mine" }, { label: "(u)se the kit's (yours is backed up)" }, { label: `(s)ave the kit's as ${name}.kit-new` }],
      { keys: ["k", "u", "s"] },
    );
    resolutions[action.path] = CONFLICT_CHOICES[choice];
  }
  if (!hasChanges(plan, (p) => resolutions[p] === "keep")) {
    ui.log(["", "Nothing to change: everything is already in place."]);
    return 0;
  }
  if (!(await ui.confirm(flow === "uninstall" ? "Uninstall?" : "Apply these changes?", false))) return cancelled(ui);
  ui.outro(flow === "uninstall" ? "Uninstalled" : "Installed", describeResult(applyPlan({ manifest, plan, resolutions }), scanned, plan, flow === "uninstall"));
  return 0;
}

function withScan(manifest: Manifest, target: Target, env: Env) {
  return { target, scanned: scan(manifest, target, env.homeDir, env.machine) };
}

async function askProject(manifest: Manifest, ui: UI, env: Env) {
  for (;;) {
    const answer = await ui.text("Project folder", env.cwd);
    const folder = answer === "~" || answer.startsWith("~/") ? path.join(env.homeDir, answer.slice(1)) : path.resolve(env.cwd, answer);
    const result = withScan(manifest, projectTarget(folder), env);
    if (!result.scanned.folderProblem) return result;
    ui.warn(result.scanned.folderProblem);
  }
}

/** The AI tools to install for; at least one must stay selected. */
async function pickTools(ui: UI, start: ToolId[], scanned: ScanResult): Promise<ToolId[]> {
  const where = (id: ToolId) => (scanned.tools.inProject.includes(id) ? " (used in this project)" : scanned.tools.onMachine.includes(id) ? " (installed on this machine)" : "");
  const chosen = await ui.multiselect({
    question: "Which AI tools should the kit be installed for? ([x] = yes)",
    items: TOOL_PROFILES.map((tool) => ({ id: tool.id, label: tool.name, hint: where(tool.id) })),
    selected: start,
    plainPrompt: "Type a number to toggle it, ?number to see what it gets, or press Enter to continue: ",
    explain: (id) => {
      const tool = TOOL_PROFILES.find((t) => t.id === id)!;
      const capabilities = capabilitiesOf(tool);
      return [tool.name, ...(Object.keys(CAPABILITY_LABELS) as (keyof ToolCapabilities)[]).map((kind) => `  ${CAPABILITY_LABELS[kind]}: ${capabilities[kind].detail}`)];
    },
    toggle: (selected, id) => ({ selected: selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id] }),
    required: "Choose at least one tool. \"Any other agent\" covers tools that read AGENTS.md.",
  });
  return chosen as ToolId[];
}

/** "Minimal (a, b, c)" for small presets; the capitalised name for the rest. */
function presetLabel(manifest: Manifest, name: string): string {
  const title = `${name[0].toUpperCase()}${name.slice(1).replace(/-/g, " ")}`;
  const members = manifest.presets[name];
  return members.length <= 5 ? `${title} (${members.map((id) => manifest.components.find((c) => c.id === id)?.name ?? id).join(", ")})` : title;
}

const HARNESS_QUESTIONS: Record<HarnessSetting, [string, string[]]> = {
  ask: ["When may the agent ask you how to do things?", ["At kickoff only, for non-trivial work", "At kickoff for everything non-trivial, even when the Profile decides", "Never: use the Profile"]],
  mode: ["Default mode?", ["Standard (feature workflow)", "Quick (quick-fix)", "Strict (all reviewers, checks after every edit)"]],
  execution: ["Execution default?", ["Single session (cheapest)", "Sub-agents for independent slices (faster, more tokens)", "Fresh session per plan (handoff file and prompt)"]],
  verification: ["When do checks run?", ["Final gate only (saves tokens)", "Continuous: quick checks after every edit"]],
  cost: ["Cost posture?", ["Balanced", "Save tokens", "Max quality"]],
};

/** The optional Harness Profile step: the same answers the harness-setup skill would ask for, pre-filled now. */
async function askHarness(ui: UI): Promise<HarnessAnswers | undefined> {
  if (!(await ui.confirm("Set up your Harness Profile now (5 quick questions)? Skip it and the agent asks at the first non-trivial task.", false))) return undefined;
  const answers: Record<string, string> = {};
  for (const [key, [question, labels]] of Object.entries(HARNESS_QUESTIONS) as [HarnessSetting, [string, string[]]][]) {
    answers[key] = HARNESS_SETTINGS[key].values[await ui.select(question, labels.map((label) => ({ label })))];
  }
  ui.log(["", "These go into .agent-kit/harness.conf when you apply (an existing one is kept); the agent writes the matching section in AGENTS.md on first use."]);
  return harnessAnswers(answers);
}

/** The commands the pre-commit check runs, starting from the ones found in the project's scripts. */
async function askChecks(ui: UI, target: Target): Promise<string> {
  const suggested = suggestChecks(target);
  const help = suggested ? ["Suggested from your project's files (press Enter to keep):", ...suggested.trimEnd().split("\n").map((line) => `    ${line}`)] : [];
  return ui.lines('Commands to run before each commit, one per line as "name: command", under [fast] (lint, type-check) or [gate] (tests, build). Finish with an empty line.', suggested, help);
}

/** The components, with explanations and the dependency rules. */
async function pickComponents(manifest: Manifest, ui: UI, start: string[]): Promise<string[]> {
  const nameOf = (id: string) => manifest.components.find((c) => c.id === id)?.name ?? id;
  return ui.multiselect({
    question: "Components ([x] = will be installed):",
    items: manifest.components.map((c) => ({ id: c.id, label: c.name, hint: `: ${c.summary}`, description: c.summary, group: c.category })),
    selected: resolveSelection(manifest, start).selected,
    plainPrompt: "Type a number to toggle it, ?number to explain it, or press Enter to continue: ",
    explain: (id) => {
      const component = manifest.components.find((c) => c.id === id)!;
      const { what, when, example } = component.explanation;
      return [
        component.name,
        `  What it is: ${what}`,
        `  When it's used: ${when}`,
        `  Example: ${example}`,
        ...(component.dependsOn.length > 0 ? [`  Also installs: ${component.dependsOn.map(nameOf).join(", ")}`] : []),
        ...(component.external.length > 0 ? [`  Needs (not installed by this tool): ${component.external.join("; ")}`] : []),
      ];
    },
    toggle: (selected, id) => {
      const component = manifest.components.find((c) => c.id === id)!;
      const isSelected = selected.includes(id);
      const blockers = isSelected ? blockersFor(manifest, selected, id) : [];
      if (blockers.length > 0) {
        return { message: blockers.includes("required") ? `${component.name} is always installed.` : `${component.name} can't be removed while ${blockers.map(nameOf).join(", ")} ${blockers.length === 1 ? "is" : "are"} selected.` };
      }
      return { selected: resolveSelection(manifest, isSelected ? selected.filter((s) => s !== id) : [...selected, id]).selected };
    },
    annotate: (id, selected) => {
      const component = manifest.components.find((c) => c.id === id)!;
      if (component.required) return " (always installed)";
      const why = resolveSelection(manifest, selected).reasons[id]?.filter((r) => r !== "required").map(nameOf);
      return why?.length ? ` (needed by ${why.join(", ")})` : "";
    },
  });
}

async function askProjectInfo(ui: UI, target: Target, scanned: ScanResult): Promise<ProjectInfo | undefined> {
  if (hasProjectSection(target)) {
    ui.log(["", "Your CLAUDE.md/AGENTS.md already has a \"## Project Overview\" section, so no project questions. Edit it directly whenever you like."]);
    return undefined;
  }
  if (!(await ui.confirm("Describe your project for the agent now? It becomes the project section of AGENTS.md and stays yours.", false))) return undefined;

  const suggestion = suggestProjectInfo(target, scanned.stack);
  const info: ProjectInfo = {};
  for (const [key, label, isMultiline] of PROJECT_FIELDS) {
    const suggested = suggestion[key] ?? "";
    if (!isMultiline) {
      info[key] = await ui.text(label, suggested);
      continue;
    }
    const help = suggested ? ["Suggested from your project files (press Enter to keep):", ...suggested.split("\n").map((line) => `    ${line}`)] : [];
    info[key] = await ui.lines(`${label}. Several lines are fine; finish with an empty line.`, suggested, help);
  }
  return info;
}
