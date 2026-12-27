// The commands that install DayOneKit, by tool, for the homepage and the install page.

/** Each command in parts, [kind, text], so the pages can colour them. The kinds: cmd, flag, url and op. */
export const installCommands = (siteUrl) => [
  { id: "unix", tab: "curl", prompt: "$", note: "On macOS and Linux, and in Git Bash on Windows. No Node.js needed.", parts: [["cmd", "curl"], ["flag", " -fsSL"], ["url", ` ${siteUrl}/install.sh`], ["op", " |"], ["cmd", " bash"]] },
  { id: "windows", tab: "PowerShell", prompt: ">", note: "On Windows. No Node.js needed.", parts: [["cmd", "irm"], ["url", ` ${siteUrl}/install.ps1`], ["op", " |"], ["cmd", " iex"]] },
  { id: "npm", tab: "npm", prompt: "$", note: "On any system with Node.js 18 or newer.", parts: [["cmd", "npx"], ["url", " dayonekit"]] },
  { id: "pnpm", tab: "pnpm", prompt: "$", note: "On any system with Node.js 18 or newer and pnpm.", parts: [["cmd", "pnpm"], ["flag", " dlx"], ["url", " dayonekit"]] },
  { id: "bun", tab: "Bun", prompt: "$", note: "On any system with Bun and Node.js 18 or newer.", parts: [["cmd", "bunx"], ["url", " dayonekit"]] },
];

/** The tabs and their commands as HTML. The first one shows without scripts; install-tabs.js picks the visitor's system. */
export function installTabs(siteUrl) {
  const systems = installCommands(siteUrl);
  const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const tab = ({ id, tab: name }, i) => `<button type="button" role="tab" id="tab-${id}" data-system="${id}" aria-controls="run-${id}" aria-selected="${i === 0}"${i === 0 ? "" : ' tabindex="-1"'}>${escape(name)}</button>`;
  const panel = ({ id, prompt, note, parts }, i) => `<div role="tabpanel" id="run-${id}" aria-labelledby="tab-${id}"${i === 0 ? "" : " hidden"}><div class="shell-line"><span class="shell-prompt" aria-hidden="true">${escape(prompt)}</span><code>${parts.map(([kind, text]) => `<span class="tok-${kind}">${escape(text)}</span>`).join("")}</code><button class="shell-copy" type="button">Copy</button></div><p class="shell-note">${escape(note)}</p></div>`;
  return `<div class="shell"><div class="shell-tabs" role="tablist" aria-label="Install with">${systems.map(tab).join("")}</div>${systems.map(panel).join("")}</div>`;
}
