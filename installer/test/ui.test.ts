import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";
import { loadManifest } from "../src/core/manifest.js";
import { readRecord } from "../src/core/record.js";
import { presetSelection } from "../src/core/resolve.js";
import { projectTarget } from "../src/core/target.js";
import { InputEndedError } from "../src/terminal.js";
import { LOGO } from "../src/brand.js";
import { CancelledError, createUI, wrap } from "../src/ui.js";
import { runSetup, runWizard } from "../src/wizard.js";
import { makeFixture, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const KEY = { up: "\u001b[A", down: "\u001b[B", left: "\u001b[D", enter: "\r", space: " ", backspace: "\u007f", ctrlC: "\u0003" };
const plainText = (text: string) => text.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, "");

/** A fake terminal: input that can go raw, output with a size. Keys are typed up front; the UI queues them. */
function terminal(keys: string[], size = { columns: 100, rows: 40 }, env: NodeJS.ProcessEnv = { TERM: "xterm-256color" }) {
  const input = Object.assign(new PassThrough(), { isTTY: true, rawModes: [] as boolean[], setRawMode(mode: boolean) { input.rawModes.push(mode); return input; } });
  const output = Object.assign(new PassThrough(), { isTTY: true, ...size });
  let printed = "";
  output.on("data", (chunk) => (printed += chunk));
  const ui = createUI(input, output, env);
  for (const key of keys) input.write(key);
  return { ui, input, output: () => printed, text: () => plainText(printed) };
}

test("interactive select: arrows move (and wrap), Enter chooses; the answer replaces the menu", async () => {
  const t = terminal([KEY.down, KEY.down, KEY.enter]);
  assert.equal(await t.ui.select("What next?", [{ label: "Install", hint: "(Enter)" }, { label: "Customize…" }, { label: "Cancel" }]), 2);
  assert.match(t.text(), /◆  What next\?/);
  assert.match(t.text(), /● Install  \(Enter\)/);
  assert.match(t.text(), /◇  What next\?\n│  Cancel/);
  const wrap = terminal([KEY.up, KEY.enter]);
  assert.equal(await wrap.ui.select("Q", [{ label: "a" }, { label: "b" }, { label: "c" }]), 2, "up from the first wraps to the last");
  t.ui.close();
  wrap.ui.close();
});

test("interactive multiselect: space toggles, a blocked item says why, an empty required list says so", async () => {
  const t = terminal([KEY.space, KEY.down, KEY.space, KEY.enter, KEY.down, KEY.space, KEY.enter]);
  const chosen = await t.ui.multiselect({
    question: "Pick",
    items: [{ id: "a", label: "Alpha" }, { id: "b", label: "Beta" }, { id: "c", label: "Gamma" }],
    selected: ["a"],
    plainPrompt: "",
    explain: (id) => [id, `  About ${id}`],
    toggle: (selected, id) => (id === "b" ? { message: "Beta can't be removed while Alpha is selected." } : { selected: selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id] }),
    required: "Choose at least one.",
  });
  assert.deepEqual(chosen, ["c"]);
  assert.match(t.text(), /Beta can't be removed while Alpha is selected\./);
  assert.match(t.text(), /Choose at least one\./);
  assert.match(t.text(), /About a/, "the focused item is explained under the list");
  assert.match(t.text(), /◇  Pick\n│  1 selected: Gamma/);
  t.ui.close();
});

test("interactive multiselect scrolls a long list to keep the cursor in view", async () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}` }));
  const t = terminal([...Array(25).fill(KEY.down), KEY.space, KEY.enter], { columns: 100, rows: 20 });
  const chosen = await t.ui.multiselect({ question: "Many", items, selected: [], plainPrompt: "", explain: (id) => [id], toggle: (s, id) => ({ selected: [...s, id] }) });
  assert.deepEqual(chosen, ["i25"]);
  assert.match(t.text(), /↑ \d+ more/);
  assert.match(t.text(), /↓ \d+ more/);
  t.ui.close();
});

test("interactive confirm: y/n, arrows, and Enter keeps the default", async () => {
  const yes = terminal(["y"]);
  assert.equal(await yes.ui.confirm("Apply?", false), true);
  const flip = terminal([KEY.left, KEY.enter]);
  assert.equal(await flip.ui.confirm("Apply?", true), false);
  const keep = terminal([KEY.enter]);
  assert.equal(await keep.ui.confirm("Apply?", true), true);
  for (const t of [yes, flip, keep]) t.ui.close();
});

test("interactive text and lines: typing, backspace, defaults, several lines", async () => {
  const t = terminal(["a", "b", "c", KEY.backspace, KEY.enter, KEY.enter, "x", KEY.enter, "y", KEY.enter, KEY.enter, KEY.enter]);
  assert.equal(await t.ui.text("Name", "default"), "ab");
  assert.equal(await t.ui.text("Folder", "/here"), "/here", "Enter on an empty line keeps the default");
  assert.equal(await t.ui.lines("Commands", "", ["help"]), "x\ny");
  assert.equal(await t.ui.lines("Checks", "lint: true", []), "lint: true", "an empty first line keeps the suggestion");
  t.ui.close();
});

test("Ctrl+C cancels, and closing always gives the terminal back (raw mode off, cursor shown)", async () => {
  const t = terminal([KEY.ctrlC]);
  await assert.rejects(t.ui.select("Q", [{ label: "a" }]), CancelledError);
  t.ui.close();
  assert.deepEqual(t.input.rawModes, [true, false]);
  assert.ok(t.output().endsWith("\u001b[?25h"));
});

test("input ending mid-prompt is reported, not hung on", async () => {
  const t = terminal([]);
  t.input.end();
  await assert.rejects(t.ui.select("Q", [{ label: "a" }]), InputEndedError);
  t.ui.close();
});

test("NO_COLOR turns colour off but keeps the arrows; CI and TERM=dumb get the plain prompts", async () => {
  const t = terminal([KEY.enter], undefined, { TERM: "xterm", NO_COLOR: "1" });
  await t.ui.select("Q", [{ label: "a" }]);
  assert.doesNotMatch(t.output(), /\u001b\[(1|2|3\d|7)m/, "no colour codes");
  assert.match(t.text(), /◆  Q/);
  t.ui.close();
  for (const env of [{ TERM: "xterm", CI: "true" }, { TERM: "dumb" }]) {
    const plain = terminal(["1\n"], undefined, env);
    assert.equal(await plain.ui.select("Q", [{ label: "a" }]), 0);
    assert.match(plain.output(), /1\) a\nChoose \[1\]: /);
    assert.deepEqual(plain.input.rawModes, [], "no raw mode");
    plain.ui.close();
  }
});

test("long lines are cut to the terminal width, so redraws stay exact", async () => {
  const t = terminal([KEY.enter], { columns: 50, rows: 30 });
  await t.ui.select("Q", [{ label: "x".repeat(200) }]);
  for (const line of t.text().split("\n")) assert.ok(line.length <= 49, `${line.length}: ${line}`);
  t.ui.close();
});

/** Runs a whole flow through the interactive renderer with keys typed up front. */
async function interactive(run: typeof runSetup, keys: string[], cwd: string, homeDir = tempDir("kit-home-")) {
  const input = Object.assign(new PassThrough(), { isTTY: true, setRawMode: () => input });
  const output = Object.assign(new PassThrough(), { isTTY: true, columns: 100, rows: 40 });
  let printed = "";
  output.on("data", (chunk) => (printed += chunk));
  for (const key of keys) input.write(key);
  const code = await run(manifest, { input, output, cwd, homeDir, machine: { pathEnv: "", appsDir: null }, env: { TERM: "xterm-256color" } });
  return { code, text: plainText(printed) };
}

test("interactive quick setup: Enter installs, with the summary at the end", async () => {
  const dir = makeFixture("existing-settings");
  const { code, text } = await interactive(runSetup, [KEY.enter], dir);
  assert.equal(code, 0, text);
  assert.match(text, /┌  DayOneKit setup/);
  assert.match(text, /◇  Found in .*\n│  Tools found: +Claude Code/);
  assert.match(text, /└  ✓ Installed\n/);
  assert.match(text, /Done: \d+ file\(s\) changed/);
  assert.deepEqual(readRecord(projectTarget(dir), manifest)!.components.sort(), presetSelection(manifest, "recommended").sort());
});

test("interactive quick setup: Cancel with the arrows writes nothing; Ctrl+C too", async () => {
  for (const keys of [[KEY.up, KEY.enter], [KEY.ctrlC]]) {
    const dir = makeFixture("empty");
    const { code, text } = await interactive(runSetup, keys, dir);
    assert.equal(code, 1);
    assert.match(text, /Cancelled\. Nothing was written\./);
    assert.ok(!existsSync(path.join(dir, "AGENTS.md")));
  }
});

test("interactive guided steps: a whole install by keys (folder, tools, preset, parts, skip info, confirm)", async () => {
  const dir = makeFixture("empty");
  const keys = [KEY.enter, ...dir.split(""), KEY.enter, KEY.enter, KEY.down, KEY.enter, KEY.enter, "n", "y"];
  const { code, text } = await interactive(runWizard, keys, tempDir("kit-cwd-"));
  assert.equal(code, 0, text);
  assert.match(text, /◇  Where should the kit go\?\n│  A project folder/);
  assert.match(text, /◇  Start from a preset:?\n│  Minimal/);
  assert.match(text, /└  ✓ Installed\n/);
  assert.deepEqual(readRecord(projectTarget(dir), manifest)!.components.sort(), presetSelection(manifest, "minimal").sort());
});

test("wrap keeps every word, splits words longer than the line, and keeps list indents", () => {
  assert.deepEqual(wrap("short", 20), ["short"]);
  assert.deepEqual(wrap("one two three four five", 10), ["one two", "three four", "five"]);
  assert.deepEqual(wrap("  - Restart your AI tools so they load the rules", 22), ["  - Restart your AI", "    tools so they load", "    the rules"]);
  assert.deepEqual(wrap("/a/very/long/path/without/spaces", 10).join(""), "/a/very/long/path/without/spaces");
});

test("the closing summary wraps long lines, and puts each next-step command on its own line with nothing around it to copy", () => {
  const t = terminal([], { columns: 60, rows: 30 });
  t.ui.outro("Installed", ["", "Done: 3 file(s) changed.", "Backup of the files that changed: /a/very/long/folder/name/that/does/not/fit/on/one/line", "  - Install the skills:  /plugin install mattpocock-skills@claude-plugins-official"]);
  const lines = t.text().split("\n");
  assert.equal(lines[0], "└  ✓ Installed");
  assert.ok(lines.every((line) => line.length <= 59 || line.includes("/plugin")), lines.join("\n"));
  assert.ok(lines.includes("         /plugin install mattpocock-skills@claude-plugins-official"), "a command is never broken over two lines");
  assert.ok(lines.includes("     - Install the skills"), "the step text and its command are on separate lines");
  assert.doesNotMatch(lines.slice(1).join("\n"), /[│╭╮╰╯]/);
  assert.ok(t.text().replace(/\s/g, "").includes("/a/very/long/folder/name/that/does/not/fit/on/one/line"), "the path is all there");
  t.ui.close();
});

test("the opening shows the logo in the terminal's own number of colours, and skips it when narrow or already shown", () => {
  const intro = (env: NodeJS.ProcessEnv, columns = 100) => {
    const t = terminal([], { columns, rows: 30 }, env);
    t.ui.intro("9.9.9");
    t.ui.close();
    return t;
  };
  const full = intro({ TERM: "xterm-256color", COLORTERM: "truecolor" });
  for (const row of LOGO) assert.ok(full.text().includes(row.trimEnd()), row);
  assert.match(full.output(), /\u001b\[38;2;/);
  assert.match(full.text(), /┌  DayOneKit setup  9\.9\.9/);
  const indexed = intro({ TERM: "xterm-256color" }).output();
  assert.match(indexed, /\u001b\[38;5;/);
  assert.doesNotMatch(indexed, /38;2;/);
  assert.doesNotMatch(intro({ TERM: "xterm" }).output(), /\u001b\[38;/);
  assert.doesNotMatch(intro({ TERM: "xterm-256color" }, 50).text(), /█/);
  assert.equal(intro({ TERM: "xterm-256color", DAYONEKIT_INTRO: "shown" }).text(), "");
});

test("the interactive list shows group headings, short rows, and the focused item's description underneath", async () => {
  const t = terminal([KEY.down, KEY.enter]);
  await t.ui.multiselect({
    question: "Components",
    items: [
      { id: "a", label: "Rulebook", hint: ": long plain-mode summary", description: "The rulebook, in short.", group: "Rules" },
      { id: "b", label: "Verifier", hint: ": another summary", description: "Runs the real checks.", group: "Agents" },
    ],
    selected: [],
    plainPrompt: "",
    explain: (id) => [id, "  What it is: details"],
    toggle: (s) => ({ selected: s }),
  });
  const text = t.text();
  assert.match(text, /│  Rules\n│  › ◻ Rulebook\n│  Agents\n│    ◻ Verifier\n/);
  assert.doesNotMatch(text, /long plain-mode summary/, "the plain-mode hint isn't repeated in the list");
  assert.match(text, /│    Runs the real checks\.\n│    What it is: details/, "the focused item is described underneath");
  t.ui.close();
});

test("a cancelled prompt is marked as cancelled, not left on screen as a live menu", async () => {
  const t = terminal([KEY.ctrlC]);
  await assert.rejects(t.ui.select("Where should the kit go?", [{ label: "A project folder" }]), CancelledError);
  assert.match(t.text(), /■  Where should the kit go\?\n│  Cancelled/);
  t.ui.close();
});

test("long questions and answers wrap instead of being cut", async () => {
  const t = terminal([KEY.enter], { columns: 50, rows: 30 });
  const question = "Describe your project for the agent now? It becomes the project section of AGENTS.md and stays yours.";
  await t.ui.select(question, [{ label: "A very long answer that certainly does not fit into fifty columns at all" }]);
  const text = t.text();
  assert.ok(text.replace(/\n│  /g, " ").includes(question), "the whole question is there");
  assert.ok(text.replace(/\n│  /g, " ").includes("A very long answer that certainly does not fit into fifty columns at all"));
  for (const line of text.split("\n")) assert.ok(line.length <= 49, line);
  t.ui.close();
});
