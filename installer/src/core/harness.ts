/**
 * The Harness Profile file the hooks read (.agent-kit/harness.conf). The harness-setup skill writes it (and the
 * matching "## Harness Profile" section in AGENTS.md); the installer's optional Profile step only pre-fills it.
 * Either way it belongs to the project: never updated, recorded or removed by the installer.
 */
export const HARNESS_CONF = ".agent-kit/harness.conf";

/** Each setting's values, default first; `comment` is the order the file lists them in (as the skill's template). */
export const HARNESS_SETTINGS = {
  ask: { values: ["kickoff", "always", "never"], comment: ["kickoff", "always", "never"] },
  mode: { values: ["standard", "quick", "strict"], comment: ["quick", "standard", "strict"] },
  execution: { values: ["single", "parallel", "fresh"], comment: ["single", "parallel", "fresh"] },
  verification: { values: ["final", "continuous"], comment: ["final", "continuous"] },
  cost: { values: ["balanced", "save", "max"], comment: ["save", "balanced", "max"] },
} as const;

export type HarnessSetting = keyof typeof HARNESS_SETTINGS;
export type HarnessAnswers = { [K in HarnessSetting]: (typeof HARNESS_SETTINGS)[K]["values"][number] };

const SETTINGS = Object.keys(HARNESS_SETTINGS) as HarnessSetting[];

export const HARNESS_DEFAULTS = Object.fromEntries(SETTINGS.map((key) => [key, HARNESS_SETTINGS[key].values[0]])) as HarnessAnswers;

/** Components that read the Profile; the installer pre-fills it only when one of them is selected. */
export const PROFILE_READERS = ["harness-setup", "kickoff", "sense-hook"];

/** Validated answers from an untrusted object (the GUI's request), with defaults for the ones left out. */
export function harnessAnswers(value: unknown): HarnessAnswers {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("The Harness Profile must be an object.");
  const answers: Record<string, string> = { ...HARNESS_DEFAULTS };
  for (const [key, setting] of Object.entries(value)) {
    if (!SETTINGS.includes(key as HarnessSetting)) throw new Error(`Unknown Harness Profile setting "${key}".`);
    const { values, comment }: { values: readonly string[]; comment: readonly string[] } = HARNESS_SETTINGS[key as HarnessSetting];
    if (typeof setting !== "string" || !values.includes(setting)) throw new Error(`${key} must be one of ${comment.join(", ")}.`);
    answers[key] = setting;
  }
  return answers as HarnessAnswers;
}

export function renderHarnessConf(answers: HarnessAnswers): string {
  const lines = SETTINGS.map((key) => `${`${key}: ${answers[key]}`.padEnd(23)} # ${HARNESS_SETTINGS[key].comment.join(" | ")}`);
  return `# Harness Profile for the kit's hooks. The same choices are in AGENTS.md under "## Harness Profile".\n${lines.join("\n")}\n`;
}
