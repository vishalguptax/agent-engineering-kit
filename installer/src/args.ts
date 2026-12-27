import { parseArgs } from "node:util";
import { CONFLICT_CHOICES, type ConflictChoice } from "./core/plan.js";
import { isToolId, TOOL_PROFILES, type ToolId } from "./tools/profiles.js";

export interface CliOptions {
  target?: string;
  isGlobal: boolean;
  preset?: string;
  components?: string[];
  tools?: ToolId[];
  isDryRun: boolean;
  isYes: boolean;
  isUninstall: boolean;
  /** Markdown file with the user's own project section. */
  projectInfoFile?: string;
  onConflict: ConflictChoice;
  /** Per-file conflict choices (--resolve path=choice); others use onConflict. */
  resolutions: Record<string, ConflictChoice>;
  /** File with the pre-commit check commands (checks component). */
  checksFile?: string;
  /** The guided installer with every choice, instead of the quick setup. */
  isTerminal: boolean;
  isHelp: boolean;
  isVersion: boolean;
  isListTools: boolean;
  isListComponents: boolean;
}

/** The help text; presets come from the manifest, so new ones show up here without an edit. */
export function usage(presets: string[]): string {
  return `DayOneKit installer

Usage:
  npx dayonekit                    Quick setup in this folder: see what it found, then install
  npx dayonekit --terminal         Every choice, step by step
  npx dayonekit [options]          Scriptable, no prompts with --yes

Options:
  --target <path>          Install into this project folder
  --global                 Install into ~/.claude, or $CLAUDE_CONFIG_DIR when set (applies to all your projects)
  --preset <name>          ${presets.join(" | ")}
                           (default: recommended, or what is already installed when updating)
  --components a,b,c       Exact components to install (dependencies are added)
  --tools a,b,c            AI tools to install for (default: the ones this project uses)
  --dry-run                Show what would change; write nothing
  --yes                    Don't ask for confirmation
  --on-conflict <choice>   keep (default) | kit | kit-new, for files that differ from the kit
  --resolve <path>=<choice>  The choice for one conflicting file; repeat for more.
                           Overrides --on-conflict for that file.
  --checks <file>          Commands for the pre-commit checks, one "name: command" per line
                           (checks component; default: suggested from your scripts)
  --project-info <file>    Markdown describing your project, added to AGENTS.md once,
                           outside the kit's block (it stays yours)
  --uninstall              Undo the kit's changes using the install record
  --terminal               Every choice, step by step: folder or global, tools, preset,
                           components, project info, checks and the Harness Profile
  --list-tools             Show the supported AI tools and what each one gets
  --list-components        Show every component and preset
  --version                Show the version
  --help                   Show this help`;
}

export function parseCliArgs(argv: string[]): CliOptions {
  const { values } = parseArgs({
    args: argv,
    options: {
      target: { type: "string" },
      global: { type: "boolean", default: false },
      preset: { type: "string" },
      components: { type: "string" },
      tools: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      yes: { type: "boolean", default: false },
      uninstall: { type: "boolean", default: false },
      "project-info": { type: "string" },
      "on-conflict": { type: "string", default: "keep" },
      resolve: { type: "string", multiple: true },
      checks: { type: "string" },
      // Accepted so scripts written for the 1.2 browser installer keep working; it has nothing to open now.
      "no-open": { type: "boolean", default: false },
      terminal: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
      version: { type: "boolean", default: false },
      "list-tools": { type: "boolean", default: false },
      "list-components": { type: "boolean", default: false },
    },
    strict: true,
  });
  if (values.target && values.global) throw new Error("Use either --target <path> or --global, not both.");
  if (values.preset && values.components) throw new Error("Use either --preset or --components, not both.");
  const onConflict = values["on-conflict"] as ConflictChoice;
  if (!CONFLICT_CHOICES.includes(onConflict)) {
    throw new Error(`--on-conflict must be one of: ${CONFLICT_CHOICES.join(", ")}.`);
  }
  return {
    target: values.target,
    isGlobal: values.global,
    preset: values.preset,
    components: values.components?.split(",").map((id) => id.trim()).filter(Boolean),
    tools: values.tools === undefined ? undefined : parseTools(values.tools),
    isDryRun: values["dry-run"],
    isYes: values.yes,
    isUninstall: values.uninstall,
    projectInfoFile: values["project-info"],
    onConflict,
    resolutions: parseResolutions(values.resolve ?? []),
    checksFile: values.checks,
    isTerminal: values.terminal,
    isHelp: values.help,
    isVersion: values.version,
    isListTools: values["list-tools"],
    isListComponents: values["list-components"],
  };
}

function parseResolutions(values: string[]): Record<string, ConflictChoice> {
  const resolutions: Record<string, ConflictChoice> = {};
  for (const value of values) {
    const at = value.lastIndexOf("=");
    const [file, choice] = [value.slice(0, at), value.slice(at + 1)];
    if (at <= 0 || !CONFLICT_CHOICES.includes(choice as ConflictChoice)) {
      throw new Error(`--resolve needs <path>=<choice>, with the choice one of: ${CONFLICT_CHOICES.join(", ")} (got "${value}").`);
    }
    resolutions[file] = choice as ConflictChoice;
  }
  return resolutions;
}

function parseTools(value: string): ToolId[] {
  const ids = value.split(",").map((id) => id.trim()).filter(Boolean);
  const unknown = ids.filter((id) => !isToolId(id));
  if (unknown.length > 0 || ids.length === 0) {
    throw new Error(`Unknown tool(s): ${unknown.join(", ") || "(none given)"}. Choose from: ${TOOL_PROFILES.map((t) => t.id).join(", ")}.`);
  }
  return ids as ToolId[];
}
