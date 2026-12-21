import { parseFrontmatter, renderFrontmatter, type Frontmatter } from "./frontmatter.js";

/** Agent Skills spec (agentskills.io/specification) limits. */
const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 1024;
/** `triggers` is derived from `disable-model-invocation`; it's accepted so a rendered skill renders to itself. */
const ALLOWED_FIELDS = ["name", "description", "disable-model-invocation", "triggers"];

/**
 * The one SKILL.md every tool gets: spec frontmatter (name, description) plus, for skills that only run when asked,
 * `disable-model-invocation` (Claude Code, Cursor, Copilot, Grok, OpenCode, Zed) and `triggers: ["user"]` (Devin);
 * tools ignore the field that isn't theirs. Codex reads its switch from a separate file: codexSkillPolicy().
 * Every location gets this same text, so tools that see two copies see identical ones.
 */
export function renderSkill(source: string, folderName: string): string {
  const label = `skill "${folderName}"`;
  const { data, body } = parseFrontmatter(source, label);
  const unknown = Object.keys(data).filter((key) => !ALLOWED_FIELDS.includes(key));
  if (unknown.length > 0) throw new Error(`${label}: unsupported frontmatter field(s) ${unknown.join(", ")}.`);
  const { name, description } = data;
  if (typeof name !== "string" || !NAME_PATTERN.test(name) || name.length > MAX_NAME_LENGTH) {
    throw new Error(`${label}: name must be 1-${MAX_NAME_LENGTH} lowercase letters, digits and hyphens.`);
  }
  if (name !== folderName) throw new Error(`${label}: name "${name}" must match its folder name.`);
  if (typeof description !== "string" || description.trim() === "") throw new Error(`${label}: needs a description.`);
  if (description.length > MAX_DESCRIPTION_LENGTH) throw new Error(`${label}: description is over ${MAX_DESCRIPTION_LENGTH} characters.`);

  const frontmatter: Frontmatter = { name, description };
  if (isManualOnly(data)) {
    frontmatter["disable-model-invocation"] = true;
    frontmatter.triggers = ["user"];
  }
  return renderFrontmatter(frontmatter, body);
}

/** Whether a kit skill runs only when the user asks for it. */
export function isManualOnlySkill(source: string, folderName: string): boolean {
  return isManualOnly(parseFrontmatter(source, `skill "${folderName}"`).data);
}

function isManualOnly(data: Frontmatter): boolean {
  return data["disable-model-invocation"] === true;
}

/** Codex's `agents/openai.yaml` beside SKILL.md that stops it starting the skill on its own (developers.openai.com/codex/skills). */
export function codexSkillPolicy(): string {
  return "policy:\n  allow_implicit_invocation: false\n";
}
