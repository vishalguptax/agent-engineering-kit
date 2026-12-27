import { markersFor } from "./text-block.js";
import { checksIn } from "./suggest-checks.js";
import { projectScripts } from "./scan.js";
import { readTargetFile, type Target } from "./target.js";

/** What the user tells the installer about their project. Every field is optional. */
export interface ProjectInfo {
  overview?: string;
  stack?: string;
  commands?: string;
  keyDirs?: string;
  conventions?: string;
  doDont?: string;
  /** How the workflow skills should behave here (plans, tests, commits, when to ask). */
  workflow?: string;
  notes?: string;
  /** CLI --project-info: the user's own Markdown, used as-is instead of the fields. */
  markdown?: string;
}

/** Heading that marks an existing project section; the installer never adds a second one. */
export const PROJECT_HEADING = /^## Project Overview\b/m;

const MAX_SUGGESTED_COMMANDS = 12;

/** Script names come from the project, which may be an untrusted clone, and end up in instructions agents follow. */
const PLAIN_SCRIPT_NAME = /^[\w@.:/+-]+$/;

/** Whether CLAUDE.md or AGENTS.md already has a project section. Unreadable files (e.g. symlinks) count as no. */
export function hasProjectSection(target: Target): boolean {
  return ["CLAUDE.md", "AGENTS.md"].some((file) => {
    try {
      return PROJECT_HEADING.test(readTargetFile(target, file) ?? "");
    } catch {
      return false;
    }
  });
}

/** The project section for CLAUDE.md/AGENTS.md, following Appendix A of the rules. null if nothing was filled in. */
export function renderProjectSection(info: ProjectInfo): string | null {
  const clean = (value?: string) => value?.replace(/\r\n/g, "\n").trim() ?? "";
  if (clean(info.markdown)) return checked(`${clean(info.markdown)}\n`);

  const overview = [clean(info.overview), clean(info.stack) && `- Tech stack: ${clean(info.stack)}`].filter(Boolean).join("\n");
  const sections: [string, string][] = [
    ["Project Overview", overview],
    ["Commands", clean(info.commands)],
    ["Key Directories", clean(info.keyDirs)],
    ["Conventions", clean(info.conventions)],
    ["Do / Don't (learned from past mistakes)", clean(info.doDont)],
    ["Workflow Preferences", clean(info.workflow)],
    ["Additional Context", clean(info.notes)],
  ];
  const filled = sections.filter(([, body]) => body !== "").map(([title, body]) => `## ${title}\n${body}\n`);
  return filled.length === 0 ? null : checked(filled.join("\n"));
}

function checked(section: string): string {
  const { start, end } = markersFor("html");
  if (section.includes(start) || section.includes(end)) {
    throw new Error("The project info contains the kit's marker comments; please remove them.");
  }
  return section;
}

/** Pre-fills the form from the project's own files, so users only correct instead of typing. */
export function suggestProjectInfo(target: Target, stack: string[], repository = target.root): ProjectInfo {
  return { stack: stack.join(", "), commands: suggestCommands(target, repository).join("\n") };
}

function suggestCommands(target: Target, repository: string): string[] {
  const { scripts, makeTargets } = projectScripts(target, repository);
  const commands = [...[...scripts].filter(([name]) => PLAIN_SCRIPT_NAME.test(name)), ...makeTargets.map((name) => [name, `make ${name}`])];
  if (commands.length === 0) commands.push(...checksIn(target, repository).filter((c) => c.language !== "js").map((c) => [c.name, c.command]));
  return commands.map(([name, command]) => `- ${name}: \`${command}\``).slice(0, MAX_SUGGESTED_COMMANDS);
}

/** The template with the stack and commands found in the project; everything else stays open for the user or their agent. */
export function prefillTemplate(template: string, { stack, commands }: ProjectInfo): string {
  let text = template.replace(/\r\n/g, "\n");
  if (stack) text = text.replace(/^- Tech stack:$/m, () => `- Tech stack: ${stack}`);
  if (commands) text = text.replace(/^(## Commands\n)(?:- .*\n)+/m, (_, heading: string) => `${heading}${commands}\n`);
  return text;
}

/** The "Project-Specific Section Template" code block from Appendix A of the rules file. */
export function extractProjectTemplate(rulesText: string): string | null {
  const appendix = rulesText.indexOf("## Appendix A");
  if (appendix === -1) return null;
  const fence = /```md\r?\n([\s\S]*?)```/.exec(rulesText.slice(appendix));
  return fence ? fence[1] : null;
}
