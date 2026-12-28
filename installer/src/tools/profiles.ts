/**
 * Everything the installer knows about each AI coding tool, as data. Formats have code (src/render); tools don't.
 * Sources are the tools' official docs, checked on the date in `checked`. Only documented behaviour goes here:
 * anything a tool's docs don't confirm is a `note` for the user, never a guess.
 */

export type ToolId =
  | "claude-code"
  | "codex"
  | "cursor"
  | "copilot"
  | "gemini"
  | "antigravity"
  | "grok"
  | "windsurf"
  | "kiro"
  | "opencode"
  | "kilo"
  | "junie"
  | "augment"
  | "cline"
  | "zed"
  | "amp"
  | "warp"
  | "aider"
  | "generic";

/** Agent file formats the renderers know. The folder decides the file name (e.g. Copilot uses `<name>.agent.md`). */
export type AgentFormat =
  | "claude-md"
  | "cursor-md"
  | "copilot-agent-md"
  | "gemini-md"
  | "antigravity-md"
  | "kiro-md"
  | "opencode-md"
  | "junie-md"
  | "augment-md"
  | "codex-toml";

export type InstructionsSpec =
  | { kind: "agents-md" }
  /** AGENTS.md plus a marked `@AGENTS.md` import block in CLAUDE.md. */
  | { kind: "claude-import" }
  /** AGENTS.md plus "AGENTS.md" in `context.fileName` of .gemini/settings.json (kept alongside GEMINI.md). */
  | { kind: "gemini-context" }
  | { kind: "note"; note: string };

export type HookSpec =
  | { kind: "claude-settings"; file: string }
  | { kind: "cursor-hooks"; file: string }
  | { kind: "devin-hooks"; file: string }
  | { kind: "note"; note: string };

/** Hook file formats the harness renderers know (src/render/harness-hooks.ts). */
export type HarnessHookFormat = "claude-settings" | "codex-hooks" | "cursor-hooks" | "copilot-hooks" | "gemini-settings" | "augment-settings" | "devin-hooks-v1" | "antigravity-hooks";

/**
 * A harness hook for one tool (after-edit feedback or a blocking stop), from the hook capability spike in
 * .dayonekit/plans/002-full-harness.md. Every case cites the doc page that shows it, including "none".
 */
export type HarnessHookSpec =
  | { kind: HarnessHookFormat; file: string; docs: string; note?: string }
  | { kind: "note"; note: string; docs: string }
  | { kind: "none"; docs: string };

export type NotifyHookSpec = { kind: "claude-settings" | "copilot-hooks"; file: string; docs: string } | { kind: "note"; note: string; docs: string };

/** Whether the tool's agent has a documented way to ask the user a multiple-choice question. */
export type QuestionUiSpec = { kind: "yes"; name: string; docs: string } | { kind: "note"; note: string; docs: string } | { kind: "none"; docs: string };

export type SecretGuardSpec =
  | { kind: "claude-settings"; file: string }
  | { kind: "ignore-file"; file: string; note?: string }
  | { kind: "note"; note: string };

export interface ToolProfile {
  id: ToolId;
  name: string;
  docs: string[];
  /** When the docs above were last checked (YYYY-MM-DD). */
  checked: string;
  detect: {
    /** Paths in the project that mean "this team uses the tool": pre-selects it. */
    project: string[];
    /** Signs the tool is installed on this machine (informational only; never pre-selects). */
    home?: string[];
    commands?: string[];
    macApps?: string[];
  };
  instructions: InstructionsSpec;
  /** Skill folders the tool reads in a project, preferred first. null: no skills support. */
  skills: { reads: string[] } | null;
  /** Personal skill folders (under the home folder) the tool also reads, for the collision check. */
  homeSkills?: string[];
  /** Agent folders the tool reads, preferred first, or "reference" when it has no file-based sub-agents. */
  agents: { reads: { dir: string; format: AgentFormat }[] } | { reference: string } | null;
  formatHook: HookSpec | null;
  secretGuard: SecretGuardSpec | null;
  /** A hook that runs after an edit and can send the [fast] checks' failures back to the agent (sense-hook). */
  senseHook: HarnessHookSpec;
  /** A hook that can keep the agent from finishing while the checks fail (stop-gate). */
  stopHook: HarnessHookSpec;
  /** Where the notification hook goes, or the tool's own notification setting (notify). */
  notifyHook?: NotifyHookSpec;
  questionUi: QuestionUiSpec;
  /** The file the tool's code reviewer reads review instructions from (review-policy component). */
  reviewFile?: string;
  /** Shown in the preview when one of `ifExists` is present. */
  warnings?: { ifExists: string[]; message: string }[];
  nextSteps?: string[];
  /** The tool's own command for installing Matt Pocock's skills; tools without one use `npx skills`. */
  mattSkillsCommand?: string;
}

const CHECKED = "2026-12-22";

const CLAUDE_AGENTS = { dir: ".claude/agents", format: "claude-md" } as const;

export const TOOL_PROFILES: ToolProfile[] = [
  {
    id: "claude-code",
    name: "Claude Code",
    docs: ["https://code.claude.com/docs/en/memory", "https://code.claude.com/docs/en/skills", "https://code.claude.com/docs/en/sub-agents", "https://code.claude.com/docs/en/hooks"],
    checked: CHECKED,
    reviewFile: "REVIEW.md", // /code-review and Code Review: code.claude.com/docs/en/code-review-customize
    detect: { project: ["CLAUDE.md", ".claude"], home: [".claude"], commands: ["claude"] },
    instructions: { kind: "claude-import" },
    skills: { reads: [".claude/skills"] },
    homeSkills: [".claude/skills"],
    agents: { reads: [CLAUDE_AGENTS] },
    formatHook: { kind: "claude-settings", file: ".claude/settings.json" },
    secretGuard: { kind: "claude-settings", file: ".claude/settings.json" },
    senseHook: { kind: "claude-settings", file: ".claude/settings.json", docs: "https://code.claude.com/docs/en/hooks#posttooluse-decision-control" },
    stopHook: { kind: "claude-settings", file: ".claude/settings.json", docs: "https://code.claude.com/docs/en/hooks#stop-decision-control" },
    notifyHook: { kind: "claude-settings", file: ".claude/settings.json", docs: "https://code.claude.com/docs/en/hooks#notification" },
    questionUi: { kind: "yes", name: "AskUserQuestion", docs: "https://code.claude.com/docs/en/hooks#askuserquestion" },
    nextSteps: ["Claude Code: run /agents and type / to check the agents and skills loaded."],
    mattSkillsCommand: "/plugin install mattpocock-skills@claude-plugins-official",
  },
  {
    id: "codex",
    name: "OpenAI Codex",
    docs: ["https://learn.chatgpt.com/docs/agent-configuration/agents-md", "https://learn.chatgpt.com/docs/build-skills", "https://learn.chatgpt.com/docs/agent-configuration/subagents", "https://learn.chatgpt.com/docs/hooks"],
    checked: CHECKED,
    detect: { project: [".codex"], home: [".codex"], commands: ["codex"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills"] },
    homeSkills: [".agents/skills"],
    agents: { reads: [{ dir: ".codex/agents", format: "codex-toml" }] },
    formatHook: { kind: "note", note: "Codex hooks don't report which file was edited (only the patch text), so the kit doesn't install a format hook for Codex. The optional pre-commit check covers formatting." },
    secretGuard: { kind: "note", note: "Codex blocks file access through permission profiles in .codex/config.toml, which also change its whole sandbox policy. If you want it, add a profile that denies \"**/.env*\" yourself." },
    senseHook: {
      kind: "codex-hooks",
      file: ".codex/hooks.json",
      docs: "https://learn.chatgpt.com/docs/hooks",
      note: "Codex runs project hooks only in a trusted project, after you review them with /hooks (again whenever a kit update changes them). Its hooks don't name the edited file, so the [fast] checks run on the whole project.",
    },
    stopHook: { kind: "codex-hooks", file: ".codex/hooks.json", docs: "https://learn.chatgpt.com/docs/hooks", note: "Codex runs project hooks only in a trusted project, after you review them with /hooks (again whenever a kit update changes them)." },
    notifyHook: { kind: "note", note: "Codex has its own notifications for approvals and finished turns, so the kit adds none. Set tui.notifications in ~/.codex/config.toml.", docs: "https://learn.chatgpt.com/docs/config-file/config-advanced" },
    questionUi: { kind: "note", note: "Codex's plan mode asks clarifying questions, but no question tool is documented; the agent asks with numbered options.", docs: "https://learn.chatgpt.com/guides/best-practices" },
  },
  {
    id: "cursor",
    name: "Cursor",
    docs: ["https://docs.grok.com/build/agents-window/rules", "https://docs.grok.com/build/agents-window/skills", "https://docs.grok.com/build/agents-window/subagents", "https://docs.grok.com/build/agents-window/hooks", "https://docs.grok.com/build/agents-window/reference/ignore-file"],
    checked: CHECKED,
    reviewFile: ".cursor/BUGBOT.md", // Bugbot: docs.grok.com/build/agents-window/bugbot
    detect: { project: [".cursor", ".cursorrules", ".cursorignore"], home: [".cursor"], commands: ["cursor", "cursor-agent"], macApps: ["Cursor.app"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills", ".cursor/skills", ".claude/skills", ".codex/skills"] },
    homeSkills: [".agents/skills", ".cursor/skills", ".claude/skills", ".codex/skills"],
    agents: { reads: [{ dir: ".cursor/agents", format: "cursor-md" }, CLAUDE_AGENTS, { dir: ".codex/agents", format: "codex-toml" }] },
    formatHook: { kind: "cursor-hooks", file: ".cursor/hooks.json" },
    secretGuard: { kind: "ignore-file", file: ".cursorignore" },
    senseHook: {
      kind: "cursor-hooks",
      file: ".cursor/hooks.json",
      docs: "https://docs.grok.com/build/agents-window/hooks",
      note: "Cursor's postToolUse input doesn't document the edited file, so the [fast] checks run on the whole project. Project hooks need a trusted workspace.",
    },
    stopHook: { kind: "cursor-hooks", file: ".cursor/hooks.json", docs: "https://docs.grok.com/build/agents-window/hooks", note: "Cursor can't block a stop, so the gate sends the failures as a follow-up message instead (at most 3 in a row)." },
    notifyHook: { kind: "note", note: "Cursor has its own notifications and completion sound, so the kit adds none. Turn them on in Cursor Settings > General > Notifications.", docs: "https://forum.cursor.com/t/how-to-disable-sounds-2026-version/170259" },
    questionUi: { kind: "yes", name: "the ask question tool", docs: "https://cursor.com/changelog/2-4" },
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    docs: ["https://code.visualstudio.com/docs/agent-customization/custom-instructions", "https://code.visualstudio.com/docs/agent-customization/agent-skills", "https://code.visualstudio.com/docs/agent-customization/custom-agents", "https://docs.github.com/en/copilot/reference/customization-cheat-sheet"],
    checked: CHECKED,
    reviewFile: "REVIEW.md", // code review reads it: docs.github.com/en/copilot/how-tos/use-copilot-agents/request-a-code-review/use-code-review
    detect: { project: [".github/copilot-instructions.md", ".github/instructions", ".github/agents", ".github/prompts", ".github/skills"], home: [".copilot"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".github/skills", ".claude/skills", ".agents/skills"] },
    homeSkills: [".copilot/skills", ".claude/skills", ".agents/skills"],
    agents: { reads: [{ dir: ".github/agents", format: "copilot-agent-md" }, CLAUDE_AGENTS] },
    formatHook: { kind: "note", note: "Copilot's hook input doesn't document which file was edited, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting." },
    secretGuard: { kind: "note", note: "Copilot can't be told to skip .env from inside the repo. Use content exclusion in your GitHub repository or organization settings (not supported in VS Code agent mode)." },
    senseHook: {
      kind: "copilot-hooks",
      file: ".github/hooks/dayonekit.json",
      docs: "https://docs.github.com/en/copilot/reference/hooks-reference",
      note: "Copilot's hook input doesn't document the edited file, so the [fast] checks run on the whole project. Hooks in VS Code are a preview and need a trusted folder.",
    },
    stopHook: {
      kind: "copilot-hooks",
      file: ".github/hooks/dayonekit.json",
      docs: "https://docs.github.com/en/copilot/reference/hooks-reference",
      note: "Copilot CLI and the cloud agent document blocking a stop; VS Code doesn't yet, so there the verify skill and the pre-commit checks are the fallback.",
    },
    notifyHook: { kind: "copilot-hooks", file: ".github/hooks/dayonekit.json", docs: "https://docs.github.com/en/copilot/reference/hooks-reference#notification-hook" },
    questionUi: { kind: "yes", name: "askQuestions (VS Code)", docs: "https://code.visualstudio.com/docs/agents/reference/tools-reference" },
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    docs: ["https://geminicli.com/docs/cli/gemini-md", "https://geminicli.com/docs/cli/skills", "https://geminicli.com/docs/core/subagents", "https://geminicli.com/docs/cli/gemini-ignore"],
    checked: CHECKED,
    detect: { project: ["GEMINI.md", ".gemini"], home: [".gemini"], commands: ["gemini"] },
    instructions: { kind: "gemini-context" },
    skills: { reads: [".agents/skills", ".gemini/skills"] },
    homeSkills: [".agents/skills", ".gemini/skills"],
    agents: { reads: [{ dir: ".gemini/agents", format: "gemini-md" }] },
    formatHook: { kind: "note", note: "Gemini CLI's hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting." },
    secretGuard: { kind: "ignore-file", file: ".geminiignore" },
    senseHook: {
      kind: "gemini-settings",
      file: ".gemini/settings.json",
      docs: "https://geminicli.com/docs/hooks/reference",
      note: "Gemini CLI only loads .gemini/settings.json in a trusted folder, and warns before running a project hook for the first time.",
    },
    stopHook: {
      kind: "gemini-settings",
      file: ".gemini/settings.json",
      docs: "https://geminicli.com/docs/hooks/reference",
      note: "Gemini CLI only loads .gemini/settings.json in a trusted folder, and warns before running a project hook for the first time.",
    },
    notifyHook: { kind: "note", note: "Gemini CLI has its own notifications, so the kit adds none. Set general.enableNotifications to true in ~/.gemini/settings.json.", docs: "https://geminicli.com/docs/cli/notifications/" },
    questionUi: { kind: "yes", name: "ask_user", docs: "https://geminicli.com/docs/tools/ask-user" },
    nextSteps: ["Gemini CLI: on the free tier it was replaced by Antigravity CLI on 2026-06-18 (paid and API-key use continue). If you've moved, run the installer again and pick Google Antigravity."],
  },
  {
    id: "antigravity",
    name: "Google Antigravity",
    docs: ["https://antigravity.google/docs/rules", "https://antigravity.google/docs/skills", "https://antigravity.google/docs/subagents", "https://antigravity.google/docs/permissions"],
    checked: CHECKED,
    detect: { project: [".agents/rules", ".agents/workflows", ".agents/hooks.json", ".agents/mcp_config.json", ".agent"], home: [".gemini/antigravity", ".gemini/config"], commands: ["agy"], macApps: ["Antigravity.app"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills"] },
    homeSkills: [".gemini/config/skills", ".gemini/antigravity/skills"],
    agents: { reads: [{ dir: ".agents/agents", format: "antigravity-md" }] },
    formatHook: { kind: "note", note: "Antigravity's hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting." },
    secretGuard: { kind: "note", note: "Set a deny rule for read_file(.env) in Antigravity's permission settings (Settings UI, or ~/.gemini/antigravity-cli/settings.json for the CLI)." },
    senseHook: { kind: "note", note: "Antigravity's PostToolUse hook can't send text back to the agent, so there's no feedback after edits; the verify skill and the pre-commit checks still run the [fast] checks.", docs: "https://antigravity.google/docs/hooks" },
    stopHook: {
      kind: "antigravity-hooks",
      file: ".agents/hooks.json",
      docs: "https://antigravity.google/docs/hooks/",
      note: "Workspace hooks are blocked in Restricted Mode until you trust the project's folders, and they fail open: if the script can't run, the stop is allowed. The hook runs .dayonekit/stop-gate.mjs by a project-relative path, as Antigravity's own examples do; its docs don't say which folder hooks start in.",
    },
    notifyHook: { kind: "note", note: "Antigravity has its own notifications, so the kit adds none. Turn on \"Enable notifications for agent\" in its settings.", docs: "https://antigravity.google/docs/settings/" },
    questionUi: { kind: "yes", name: "ask_question", docs: "https://antigravity.google/docs/hooks" },
  },
  {
    id: "grok",
    name: "Grok Build",
    docs: ["https://docs.grok.com/build/features/project-rules", "https://docs.grok.com/build/features/skills-plugins-marketplaces", "https://docs.grok.com/build/features/permissions"],
    checked: CHECKED,
    detect: { project: [".grok"], home: [".grok"], commands: ["grok"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".grok/skills", ".claude/skills"] },
    homeSkills: [".grok/skills", ".agents/skills"],
    agents: { reference: "Grok Build's custom agent file format isn't documented yet." },
    formatHook: null,
    secretGuard: { kind: "note", note: "Add a deny rule for reading .env to [permission] rules in .grok/config.toml." },
    senseHook: { kind: "none", docs: "https://docs.grok.com/build/features/hooks" },
    stopHook: { kind: "none", docs: "https://docs.grok.com/build/features/hooks" },
    questionUi: { kind: "none", docs: "https://docs.grok.com/build/features/hooks" },
  },
  {
    id: "windsurf",
    name: "Windsurf / Devin Desktop",
    docs: ["https://docs.devin.ai/desktop/devin-local/customizations", "https://docs.devin.ai/cli/extensibility/hooks/overview", "https://docs.devin.ai/desktop/context-awareness/devin-ignore"],
    checked: CHECKED,
    detect: { project: [".windsurf", ".devin", ".windsurfrules", ".codeiumignore"], home: [".codeium/windsurf"], macApps: ["Windsurf.app", "Devin Desktop.app"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills", ".devin/skills", ".windsurf/skills"] },
    homeSkills: [".agents/skills", ".codeium/windsurf/skills"],
    agents: { reference: "Cascade has no file-based sub-agents." },
    formatHook: {
      kind: "note",
      note: "Devin Desktop (formerly Windsurf) now reads hooks from .devin/hooks.v1.json, and its hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it (and removes the one kit 1.2 wrote in .devin/hooks.json). The optional pre-commit check covers formatting.",
    },
    secretGuard: {
      kind: "ignore-file",
      file: ".codeiumignore",
      note: "Devin Local's own file tools don't honour ignore files; to keep it out of .env, list it in .gitignore and turn off Gitignore access in its settings.",
    },
    senseHook: {
      kind: "devin-hooks-v1",
      file: ".devin/hooks.v1.json",
      docs: "https://docs.devin.ai/cli/extensibility/hooks/overview",
      note: "Devin's hook input doesn't document the edited file, so the [fast] checks run on the whole project. Hooks don't run in Restricted Mode.",
    },
    stopHook: { kind: "devin-hooks-v1", file: ".devin/hooks.v1.json", docs: "https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks", note: "Hooks don't run in Restricted Mode." },
    questionUi: { kind: "note", note: "Devin lists an ask_user_question tool but doesn't document multiple-choice options.", docs: "https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks" },
  },
  {
    id: "kiro",
    name: "Kiro",
    docs: ["https://kiro.dev/docs/steering/", "https://kiro.dev/docs/skills/", "https://kiro.dev/docs/custom-agents/creating/", "https://kiro.dev/docs/kiroignore/"],
    checked: CHECKED,
    detect: { project: [".kiro", ".kiroignore"], home: [".kiro"], commands: ["kiro", "kiro-cli"], macApps: ["Kiro.app"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".kiro/skills"] },
    homeSkills: [".kiro/skills"],
    agents: { reads: [{ dir: ".kiro/agents", format: "kiro-md" }] },
    formatHook: { kind: "note", note: "Kiro's hook input doesn't document the edited file's path, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting." },
    secretGuard: { kind: "ignore-file", file: ".kiroignore", note: "Kiro only uses .kiroignore after you add it to the kiroAgent.agentIgnoreFiles setting (IDE only)." },
    senseHook: { kind: "note", note: "Kiro's IDE adds hook output to the agent's context but its CLI ignores it, so the kit doesn't install a hook; the verify skill and the pre-commit checks run the [fast] checks.", docs: "https://kiro.dev/docs/hooks/actions" },
    stopHook: { kind: "note", note: "Kiro's docs disagree on whether a Stop hook can block, so the kit doesn't install one; the verify skill and the pre-commit checks are the fallback.", docs: "https://kiro.dev/docs/hooks/types" },
    questionUi: { kind: "none", docs: "https://kiro.dev/docs/tools" },
  },
  {
    id: "opencode",
    name: "opencode",
    docs: ["https://opencode.ai/docs/instructions/", "https://opencode.ai/docs/skills/", "https://opencode.ai/docs/agents/", "https://opencode.ai/docs/permissions/"],
    checked: CHECKED,
    detect: { project: ["opencode.json", "opencode.jsonc", ".opencode"], home: [".config/opencode"], commands: ["opencode"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".opencode/skills", ".claude/skills", ".agents/skills"] },
    homeSkills: [".config/opencode/skills", ".claude/skills", ".agents/skills"],
    agents: { reads: [{ dir: ".opencode/agents", format: "opencode-md" }] },
    formatHook: { kind: "note", note: "opencode formats edited files with its own built-in formatters; configure them under \"formatter\" in opencode.json if needed." },
    secretGuard: { kind: "note", note: "opencode already denies reading .env and .env.* by default. If you keep secrets elsewhere, add them under \"permission\" > \"read\" in opencode.json." },
    senseHook: { kind: "note", note: "opencode runs JavaScript plugins, not shell hooks, and the kit doesn't ship a plugin yet; the verify skill and the pre-commit checks run the [fast] checks.", docs: "https://opencode.ai/docs/build/plugins/server.md" },
    stopHook: { kind: "none", docs: "https://opencode.ai/docs/build/plugins/server.md" },
    questionUi: { kind: "yes", name: "question", docs: "https://opencode.ai/docs/tools.md#question" },
  },
  {
    id: "kilo",
    name: "Kilo Code",
    docs: ["https://kilo.ai/docs/customize/agents-md", "https://kilo.ai/docs/customize/skills", "https://kilo.ai/docs/customize/custom-subagents", "https://kilo.ai/docs/customize/context/kilocodeignore"],
    checked: CHECKED,
    reviewFile: "REVIEW.md", // Kilo's code review, read from the base branch, cut off after 10,000 characters
    detect: { project: ["kilo.jsonc", "kilo.json", ".kilo", ".kilocode"], home: [".config/kilo", ".kilo"], commands: ["kilo"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills", ".kilo/skills"] },
    homeSkills: [".agents/skills", ".kilo/skills"],
    agents: { reads: [{ dir: ".kilo/agents", format: "opencode-md" }] },
    formatHook: null,
    secretGuard: { kind: "note", note: "Add \"permission\": { \"read\": { \"*.env\": \"deny\" } } to kilo.jsonc (the installer doesn't edit files with comments)." },
    senseHook: { kind: "note", note: "Kilo runs JavaScript plugins, not shell hooks, and the kit doesn't ship a plugin yet; the verify skill and the pre-commit checks run the [fast] checks.", docs: "https://kilo.ai/docs/automate/extending/plugins" },
    stopHook: { kind: "none", docs: "https://kilo.ai/docs/automate/extending/plugins" },
    questionUi: { kind: "yes", name: "question", docs: "https://kilo.ai/docs/automate/tools" },
  },
  {
    id: "junie",
    name: "JetBrains Junie",
    docs: ["https://junie.jetbrains.com/docs/guidelines-and-memory.html", "https://junie.jetbrains.com/docs/agent-skills.html", "https://junie.jetbrains.com/docs/junie-cli-subagents.html"],
    checked: CHECKED,
    detect: { project: [".junie", ".aiignore"], home: [".junie"], commands: ["junie"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills", ".junie/skills"] },
    homeSkills: [".agents/skills", ".junie/skills"],
    agents: { reads: [{ dir: ".junie/agents", format: "junie-md" }] },
    formatHook: null,
    secretGuard: { kind: "ignore-file", file: ".aiignore", note: "Junie ignores .aiignore in Brave Mode." },
    senseHook: { kind: "note", note: "Junie runs hooks only from ~/.junie/config.json or a file passed with --config-location, not from the project, so add a PostToolUse hook there yourself (see its docs).", docs: "https://junie.jetbrains.com/docs/junie-cli-hooks.html" },
    stopHook: { kind: "note", note: "Junie runs hooks only from ~/.junie/config.json or a file passed with --config-location, not from the project. Its Stop hook can block; add one there yourself (see its docs).", docs: "https://junie.jetbrains.com/docs/junie-cli-hooks.html" },
    questionUi: { kind: "yes", name: "AskUserQuestion", docs: "https://junie.jetbrains.com/docs/junie-cli-subagents.html" },
    warnings: [{ ifExists: [".junie/AGENTS.md"], message: "Junie's IDE uses .junie/AGENTS.md instead of the root AGENTS.md when it exists, so it won't see the kit's rules. Add a line to .junie/AGENTS.md that says to follow the root AGENTS.md." }],
    nextSteps: ["Junie: trust this project, because Junie reads .agents/skills only in trusted projects."],
  },
  {
    id: "augment",
    name: "Augment Code",
    docs: ["https://docs.augmentcode.com/cli/rules", "https://docs.augmentcode.com/cli/skills", "https://docs.augmentcode.com/cli/subagents", "https://docs.augmentcode.com/cli/hooks"],
    checked: CHECKED,
    detect: { project: [".augment", ".augmentignore", ".augment-guidelines"], home: [".augment"], commands: ["auggie"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".augment/skills", ".claude/skills", ".agents/skills"] },
    homeSkills: [".augment/skills", ".claude/skills", ".agents/skills"],
    agents: { reads: [{ dir: ".augment/agents", format: "augment-md" }] },
    formatHook: { kind: "note", note: "Augment's hook \"command\" is a script path and its working directory isn't defined, so the kit doesn't install a format hook for it. The optional pre-commit check covers formatting." },
    secretGuard: { kind: "ignore-file", file: ".augmentignore" },
    senseHook: { kind: "augment-settings", file: ".augment/settings.json", docs: "https://docs.augmentcode.com/cli/hooks" },
    stopHook: { kind: "none", docs: "https://docs.augmentcode.com/cli/hooks" },
    questionUi: { kind: "none", docs: "https://docs.augmentcode.com/cli/permissions" },
  },
  {
    id: "cline",
    name: "Cline",
    docs: ["https://docs.cline.bot/customization/cline-rules", "https://docs.cline.bot/customization/skills", "https://docs.cline.bot/features/subagents"],
    checked: CHECKED,
    detect: { project: [".clinerules", ".cline", ".clineignore"], home: [".cline"], commands: ["cline"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".cline/skills", ".clinerules/skills", ".claude/skills"] },
    homeSkills: [".cline/skills"],
    agents: { reference: "Cline's custom agent file format isn't documented yet." },
    formatHook: null,
    secretGuard: {
      kind: "note",
      note: "Cline's .clineignore is being deprecated and doesn't block reads. To keep Cline out of .env, add its documented PreToolUse guard hook (.clinerules/hooks/PreToolUse, with Enable Hooks on), or install its \"Block Ignored File Access\" plugin, which uses .gitignore but doesn't block shell commands.",
    },
    senseHook: { kind: "note", note: "Cline's hooks are TypeScript SDK plugins (CLI and Kanban only), not shell hooks, and the kit doesn't ship one; the verify skill and the pre-commit checks run the [fast] checks.", docs: "https://docs.cline.bot/sdk/plugins.md" },
    stopHook: { kind: "none", docs: "https://docs.cline.bot/sdk/plugins.md" },
    questionUi: { kind: "yes", name: "ask_question", docs: "https://docs.cline.bot/tools-reference/all-cline-tools.md" },
  },
  {
    id: "zed",
    name: "Zed",
    docs: ["https://zed.dev/docs/ai/instructions", "https://zed.dev/docs/ai/skills", "https://zed.dev/docs/ai/tool-permissions"],
    checked: CHECKED,
    detect: { project: [".rules", ".zed"], home: [".config/zed"], commands: ["zed"], macApps: ["Zed.app"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills"] },
    homeSkills: [".agents/skills"],
    agents: { reference: "Zed has no file-based sub-agents." },
    formatHook: null,
    secretGuard: { kind: "note", note: "Deny agent access to .env with agent.tool_permissions in your Zed settings." },
    senseHook: { kind: "none", docs: "https://zed.dev/docs/tasks.md" },
    stopHook: { kind: "none", docs: "https://zed.dev/docs/tasks.md" },
    questionUi: { kind: "none", docs: "https://zed.dev/docs/ai/tools.md" },
    warnings: [
      {
        ifExists: [".rules", ".cursorrules", ".windsurfrules", ".clinerules", ".github/copilot-instructions.md", "AGENT.md"],
        message: "Zed reads only the first rules file it finds, and this project has one that comes before AGENTS.md, so Zed won't see the kit's rules. Move that file's content into AGENTS.md if you use Zed.",
      },
    ],
  },
  {
    id: "amp",
    name: "Amp",
    docs: ["https://ampcode.com/docs/customize/agents-md", "https://ampcode.com/docs/customize/skills"],
    checked: CHECKED,
    detect: { project: [".amp"], home: [".config/amp"], commands: ["amp"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills", ".claude/skills"] },
    homeSkills: [".config/agents/skills", ".agents/skills", ".config/amp/skills", ".claude/skills"],
    agents: { reference: "Amp creates sub-agents through its plugin API, not files." },
    formatHook: null,
    secretGuard: { kind: "note", note: "Amp has no ignore file; disable file reads of .env through a tool.call plugin or amp.tools.disable." },
    senseHook: { kind: "note", note: "Amp runs TypeScript plugins, not shell hooks, and the kit doesn't ship a plugin yet; the verify skill and the pre-commit checks run the [fast] checks.", docs: "https://ampcode.com/docs/plugin-api" },
    stopHook: { kind: "note", note: "Amp's agent.end plugin event can start another turn but can't block one, and the kit doesn't ship a plugin; the verify skill and the pre-commit checks are the fallback.", docs: "https://ampcode.com/docs/plugin-api" },
    questionUi: { kind: "note", note: "Amp plugins can show a selection dialog, but the agent has no documented question tool; it asks with numbered options.", docs: "https://ampcode.com/docs/plugin-api" },
  },
  {
    id: "warp",
    name: "Warp",
    docs: ["https://docs.warp.dev/agents/cli/configuration/", "https://docs.warp.dev/agents/capabilities/skills/"],
    checked: CHECKED,
    detect: { project: ["WARP.md", ".warp"], home: [".warp"], commands: ["warp"], macApps: ["Warp.app"] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills", ".warp/skills", ".claude/skills"] },
    homeSkills: [".agents/skills", ".warp/skills"],
    agents: { reference: "Warp's agent profiles are set in the app, not files." },
    formatHook: null,
    secretGuard: { kind: "note", note: "Restrict file reads in your Warp agent profile's permissions." },
    senseHook: { kind: "none", docs: "https://docs.warp.dev/agents/" },
    stopHook: { kind: "none", docs: "https://docs.warp.dev/agents/" },
    questionUi: { kind: "yes", name: "Agent questions", docs: "https://docs.warp.dev/agents/local-agents/interacting-with-agents/agent-questions/" },
  },
  {
    id: "aider",
    name: "Aider",
    docs: ["https://aider.chat/docs/usage/conventions.html", "https://aider.chat/docs/config/options.html"],
    checked: CHECKED,
    detect: { project: [".aider.conf.yml", ".aiderignore"], commands: ["aider"] },
    instructions: { kind: "note", note: "Aider doesn't read AGENTS.md by itself. Add \"read: AGENTS.md\" to .aider.conf.yml (or run aider --read AGENTS.md)." },
    skills: null,
    agents: null,
    formatHook: null,
    secretGuard: { kind: "ignore-file", file: ".aiderignore" },
    senseHook: {
      kind: "note",
      note: "Aider has no hooks, but it lints after each edit: set lint-cmd to \"sh .dayonekit/check.sh --fast\" in .aider.conf.yml (it passes the edited files) to get the [fast] checks.",
      docs: "https://aider.chat/docs/usage/lint-test.html",
    },
    stopHook: { kind: "none", docs: "https://aider.chat/docs/config/aider_conf.html" },
    questionUi: { kind: "none", docs: "https://aider.chat/docs/config/options.html" },
  },
  {
    id: "generic",
    name: "Any other agent (AGENTS.md)",
    docs: ["https://agents.md/", "https://agentskills.io/specification"],
    checked: CHECKED,
    detect: { project: [] },
    instructions: { kind: "agents-md" },
    skills: { reads: [".agents/skills"] },
    agents: { reference: "Generic agents get the agent instructions as reference files." },
    formatHook: null,
    secretGuard: null,
    senseHook: { kind: "none", docs: "https://agents.md/" },
    stopHook: { kind: "none", docs: "https://agents.md/" },
    questionUi: { kind: "none", docs: "https://agents.md/" },
  },
];

export function toolById(id: ToolId): ToolProfile {
  const profile = TOOL_PROFILES.find((t) => t.id === id);
  if (!profile) throw new Error(`Unknown tool "${id}".`);
  return profile;
}

export function isToolId(value: string): value is ToolId {
  return TOOL_PROFILES.some((t) => t.id === value);
}

/** Human-readable problems with the profile data; empty means valid. */
export function profileProblems(profiles: ToolProfile[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const checkPath = (id: string, p: string) => {
    if (p === "" || p.startsWith("/") || /^[a-zA-Z]:/.test(p) || p.split("/").includes("..")) {
      problems.push(`${id}: "${p}" must be a relative path inside the project`);
    }
  };
  for (const tool of profiles) {
    if (seen.has(tool.id)) problems.push(`duplicate tool id "${tool.id}"`);
    seen.add(tool.id);
    if (tool.docs.length === 0) problems.push(`${tool.id}: needs at least one docs link`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tool.checked)) problems.push(`${tool.id}: checked must be YYYY-MM-DD`);
    tool.detect.project.forEach((p) => checkPath(tool.id, p));
    tool.skills?.reads.forEach((p) => checkPath(tool.id, p));
    if (tool.skills && tool.skills.reads.length === 0) problems.push(`${tool.id}: skills.reads is empty`);
    if (tool.agents && "reads" in tool.agents) {
      if (tool.agents.reads.length === 0) problems.push(`${tool.id}: agents.reads is empty`);
      tool.agents.reads.forEach((l) => checkPath(tool.id, l.dir));
    }
    for (const spec of [tool.formatHook, tool.secretGuard, tool.senseHook, tool.stopHook, tool.notifyHook]) {
      if (spec && "file" in spec) checkPath(tool.id, spec.file);
    }
    for (const [name, spec] of [["senseHook", tool.senseHook], ["stopHook", tool.stopHook], ["questionUi", tool.questionUi]] as const) {
      if (!/^https:\/\//.test(spec.docs)) problems.push(`${tool.id}: ${name} needs an https docs link`);
    }
    if (tool.stopHook.kind === "augment-settings") problems.push(`${tool.id}: Augment's stop hook can't block`);
  }
  return problems;
}
