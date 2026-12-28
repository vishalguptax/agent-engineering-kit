import { toolById, type ToolId } from "../tools/profiles.js";
import { hasNode } from "./node.js";
import type { ScanResult } from "./scan.js";

export interface NextStep {
  text: string;
  /** Something to paste into the tool or terminal, if the step has one. */
  command?: string;
  isDone?: boolean;
}

/** Steps the installer deliberately does not do itself (it never runs plugin or package commands). */
export function nextSteps(scan: ScanResult, selected: string[], tools: ToolId[]): NextStep[] {
  const hasMatt = scan.mattSkills.isDetected;
  const skillTools = tools.map(toolById).filter((tool) => tool.skills !== null);
  const steps: NextStep[] = [];
  for (const tool of skillTools) {
    if (tool.mattSkillsCommand) steps.push({ text: `Install Matt Pocock's skills in ${tool.name}`, command: tool.mattSkillsCommand, isDone: hasMatt });
  }
  if (skillTools.some((tool) => !tool.mattSkillsCommand)) {
    steps.push({ text: `Install Matt Pocock's skills for your other tools (it asks which ones${hasNode() ? "" : "; needs Node.js"})`, command: "npx skills@latest add mattpocock/skills", isDone: hasMatt });
  }
  if (steps.length > 0) {
    const where = scan.target.mode === "global" ? "Set them up once in each repo you work in" : "Set them up once in this repo";
    steps.push({ text: where, command: "/setup-matt-pocock-skills", isDone: hasMatt });
  }
  steps.push({ text: "Restart your AI tools so they load the new rules, skills and agents." });
  for (const id of tools) for (const text of toolById(id).nextSteps ?? []) steps.push({ text });
  if (scan.target.mode === "project" && selected.includes("instructions")) {
    steps.push({ text: "Make it fit this project: paste this into your AI agent", command: setupPrompt(selected) });
  }
  return steps;
}

function setupPrompt(selected: string[]): string {
  if (selected.includes("setup-project")) return "Use the setup-project skill to fit the kit to this project. Show me what you suggest before you change anything.";
  const how = selected.includes("project-conventions") ? "Use the project-conventions skill to complete" : "Complete";
  return `${how} the project section of AGENTS.md from this project's files. Show me the draft before you save it.`;
}
