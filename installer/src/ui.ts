import { emitKeypressEvents } from "node:readline";
import { palette, TAGLINE } from "./brand.js";
import { createPrompter, InputEndedError } from "./terminal.js";

/**
 * Everything the setup shows or asks, as a few semantic calls. Two renderers:
 * - interactive (a real terminal): a left gutter, step symbols, colour, arrow keys;
 * - plain (pipes, CI, TERM=dumb): numbered prompts and plain text, so scripts and tests read it line by line.
 */
export interface UI {
  /** The opening line: the product name and version. */
  intro(version: string): void;
  /** A finished step: a title and its lines (already formatted text). */
  section(title: string, lines?: string[]): void;
  /** Free text, such as a plan or a result listing. */
  log(lines: string[]): void;
  warn(text: string): void;
  /** One of `choices`; returns its index. `keys` (plain mode) asks for a letter per choice instead of a number. */
  select(question: string, choices: Choice[], options?: { initial?: number; keys?: string[] }): Promise<number>;
  multiselect(spec: MultiSelect): Promise<string[]>;
  confirm(question: string, initial: boolean): Promise<boolean>;
  text(question: string, initial?: string): Promise<string>;
  /** Several lines; an empty line finishes. `help` explains what to type. */
  lines(question: string, initial: string, help: string[]): Promise<string>;
  /** The closing summary. */
  outro(title: string, lines: string[]): void;
  close(): void;
}

export interface Choice {
  label: string;
  /** A short note after the label, such as "(Enter)" or "(used in this project)". */
  hint?: string;
}

export interface MultiSelect {
  question: string;
  /** `hint` follows the label in plain mode; the interactive list shows `description` under the list instead. */
  items: { id: string; label: string; hint?: string; description?: string; group?: string }[];
  selected: string[];
  /** Plain mode's prompt, e.g. "Type a number to toggle it, ?number to explain it, or press Enter to continue: ". */
  plainPrompt: string;
  /** Lines that explain one item (its name first). */
  explain(id: string): string[];
  /** The selection after toggling `id`, or a message saying why it can't change. */
  toggle(selected: string[], id: string): { selected: string[] } | { message: string };
  /** A per-item note that depends on the selection, e.g. "(needed by /feature)". */
  annotate?(id: string, selected: string[]): string;
  /** When set, an empty selection can't be submitted; the message says why. */
  required?: string;
}

/** The user pressed Esc or Ctrl+C. */
export class CancelledError extends Error {
  constructor() {
    super("Cancelled. Nothing was written.");
  }
}

type TerminalIn = NodeJS.ReadableStream & { isTTY?: boolean; setRawMode?(mode: boolean): unknown };
type TerminalOut = NodeJS.WritableStream & { isTTY?: boolean; columns?: number; rows?: number };

export function createUI(input: NodeJS.ReadableStream, output: NodeJS.WritableStream, env: NodeJS.ProcessEnv = process.env): UI {
  const tin = input as TerminalIn;
  const tout = output as TerminalOut;
  const interactive = Boolean(tin.isTTY && tout.isTTY && typeof tin.setRawMode === "function" && env.TERM !== "dumb" && !env.CI);
  return interactive ? interactiveUI(tin, tout, env) : plainUI(input, output);
}

// ---------- plain: numbered prompts, exactly what scripts and the scenario tests read ----------

function plainUI(input: NodeJS.ReadableStream, output: NodeJS.WritableStream): UI {
  const prompter = createPrompter(input, output);
  const say = (...lines: string[]) => output.write(`${lines.join("\n")}\n`);
  return {
    intro: () => undefined,
    section: (title, lines = []) => say(title, ...lines.map((line) => `  ${line}`)),
    log: (lines) => say(...lines),
    warn: (text) => say(`! ${text}`),
    async select(question, choices, { initial = 0, keys } = {}) {
      if (keys) {
        const labels = choices.map((c) => c.label).join(", ");
        for (;;) {
          const answer = (await prompter.ask(`\n${question}: ${labels} [${keys[initial]}]: `, keys[initial])).toLowerCase();
          const index = keys.indexOf(answer[0]);
          if (index >= 0) return index;
          say(`Please type ${keys.slice(0, -1).join(", ")} or ${keys[keys.length - 1]}.`);
        }
      }
      say(question, ...choices.map((c, i) => `  ${i + 1}) ${c.label}${c.hint ? `${" ".repeat(Math.max(1, 14 - c.label.length))}${c.hint}` : ""}`));
      for (;;) {
        const answer = Number(await prompter.ask(`Choose [${initial + 1}]: `, String(initial + 1)));
        if (Number.isInteger(answer) && answer >= 1 && answer <= choices.length) return answer - 1;
        say(`Please type a number from 1 to ${choices.length}.`);
      }
    },
    async multiselect(spec) {
      let selected = [...spec.selected];
      const show = () =>
        say(
          "",
          spec.question,
          ...spec.items.map((item, i) => `  [${selected.includes(item.id) ? "x" : " "}] ${String(i + 1).padStart(2)}. ${item.label}${item.hint ?? ""}${spec.annotate?.(item.id, selected) ?? ""}`),
        );
      show();
      for (;;) {
        const answer = await prompter.ask(spec.plainPrompt);
        if (answer === "") {
          if (selected.length > 0 || !spec.required) return spec.items.map((i) => i.id).filter((id) => selected.includes(id));
          say(spec.required);
          continue;
        }
        const item = spec.items[Number(answer.replace(/^\?/, "")) - 1];
        if (!item) {
          say("That isn't one of the numbers above.");
          continue;
        }
        if (answer.startsWith("?")) {
          say("", ...spec.explain(item.id));
          continue;
        }
        const result = spec.toggle(selected, item.id);
        if ("message" in result) {
          say(result.message);
          continue;
        }
        selected = result.selected;
        show();
      }
    },
    async confirm(question, initial) {
      const answer = await prompter.ask(`\n${question} ${initial ? "[Y/n]" : "[y/N]"}: `);
      return answer === "" ? initial : /^y(es)?$/i.test(answer);
    },
    text: (question, initial = "") => prompter.ask(`${question}${initial ? ` [${initial}]` : ""}: `, initial),
    async lines(question, initial, help) {
      say("", question, ...help);
      return prompter.askLines("> ", initial);
    },
    outro: (title, lines) => say("", title, ...lines),
    close: () => prompter.close(),
  };
}

// ---------- interactive: gutter, symbols, colour and arrow keys ----------

const ESC = "\u001b[";
const S = { bar: "│", start: "┌", end: "└", done: "◇", active: "◆", warn: "▲", on: "●", off: "○", checked: "◼", unchecked: "◻", pointer: "›" };

interface Key {
  name?: string;
  sequence?: string;
  ctrl?: boolean;
}

/** Marks a line of the closing summary as something to copy. */
const COMMAND_INDENT = "      ";

/** Narrower than this, the logo and the text beside it would be cut. */
const LOGO_MIN_WIDTH = 64;

function interactiveUI(input: TerminalIn, output: TerminalOut, env: NodeJS.ProcessEnv): UI {
  const useColor = !("NO_COLOR" in env);
  const c = palette(env, useColor);
  // Some terminals (and pseudo-terminals) report 0 for an unknown size.
  const width = () => Math.max(40, (output.columns || 80) - 1);
  const height = () => Math.max(12, output.rows || 24);
  /** Cut to the terminal width (counting visible characters), so redraws can count lines exactly. */
  const fit = (line: string) => {
    let visible = 0;
    let out = "";
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "\u001b") {
        const end = line.indexOf("m", i);
        out += line.slice(i, end + 1);
        i = end;
        continue;
      }
      if (visible >= width()) return `${out}${useColor ? `${ESC}0m` : ""}`;
      out += line[i];
      visible += 1;
    }
    return out;
  };
  const write = (lines: string[]) => output.write(`${lines.map(fit).join("\n")}\n`);
  const bar = c.dim(S.bar);
  const gutter = (lines: string[]) => lines.map((line) => `${bar}  ${line}`);
  /** Plain text for the gutter, wrapped (not cut) so nothing is lost; continuation lines keep the indent. */
  const wrapped = (lines: string[]) => lines.flatMap((line) => wrap(line, width() - 3));

  /** "Stack:   TypeScript" with a quiet label, so the values stand out. */
  const labelled = (line: string) => line.replace(/^([A-Z][A-Za-z ]*:)(\s{2,})/, (_, label: string, gap: string) => `${c.dim(label)}${gap}`);

  // One queue for every key, from the start: keys typed before a prompt is ready are never lost.
  emitKeypressEvents(input);
  input.setRawMode?.(true);
  output.write(`${ESC}?25l`);
  const queue: Key[] = [];
  let waiting: ((key: Key | null) => void) | null = null;
  let ended = false;
  const onKey = (_: string, key: Key | undefined) => {
    const k = key ?? { sequence: _ };
    if (waiting) {
      const resolve = waiting;
      waiting = null;
      resolve(k);
    } else queue.push(k);
  };
  const onEnd = () => {
    ended = true;
    waiting?.(null);
  };
  input.on("keypress", onKey);
  input.on("end", onEnd);
  const nextKey = async (): Promise<Key> => {
    const key = queue.shift() ?? (ended ? null : await new Promise<Key | null>((resolve) => (waiting = resolve)));
    if (!key) throw new InputEndedError();
    if ((key.ctrl && key.name === "c") || key.name === "escape") throw new CancelledError();
    return key;
  };

  /** Draws a prompt in place: each redraw replaces the previous one. */
  let drawn = 0;
  const draw = (lines: string[]) => {
    if (drawn > 0) output.write(`${ESC}${drawn}A${ESC}0J`);
    write(lines);
    drawn = lines.length;
  };
  const settle = (lines: string[]) => {
    draw(lines);
    drawn = 0;
  };

  /** The key, or — on Esc or Ctrl+C — the prompt marked as cancelled before the cancel goes up. */
  const keyFor = async (question: string): Promise<Key> => {
    try {
      return await nextKey();
    } catch (error) {
      if (error instanceof CancelledError) settle([...heading(c.bad("■"), question, (t) => t), ...gutter([c.dim("Cancelled")]), bar]);
      throw error;
    }
  };

  /** A question as a symbol line plus wrapped continuation lines (long questions wrap instead of being cut). */
  const heading = (symbol: string, question: string, style: (text: string) => string) =>
    wrap(question, width() - 3).map((part, i) => (i === 0 ? `${symbol}  ${style(part)}` : `${bar}  ${style(part)}`));

  const ask = async <T>(question: string, render: () => string[], onKey: (key: Key) => T | undefined, answer: (value: T) => string): Promise<T> => {
    for (;;) {
      draw([...heading(c.accent(S.active), question, c.bold), ...gutter(render())]);
      const value = onKey(await keyFor(question));
      if (value !== undefined) {
        settle([...heading(c.good(S.done), question, (t) => t), ...gutter(wrapped([answer(value)]).map(c.dim)), bar]);
        return value;
      }
    }
  };

  const editor = async (question: string, initial: string, multiline: boolean, help: string[]): Promise<string> => {
    const done: string[] = [];
    let line = "";
    for (;;) {
      const placeholder = line === "" && done.length === 0 && initial ? c.dim(initial.split("\n")[0] + (initial.includes("\n") ? " …" : "")) : "";
      draw([
        ...heading(c.accent(S.active), question, c.bold),
        ...gutter([...help.map(c.dim), ...done, `${line}${placeholder}${c.inverse(" ")}`]),
        `${c.dim(S.end)}  ${c.dim(multiline ? "enter adds a line · empty line finishes · esc cancels" : "enter to accept · esc cancels")}`,
      ]);
      const key = await keyFor(question);
      if (key.name === "return" || key.name === "enter") {
        if (multiline && line !== "") {
          done.push(line);
          line = "";
          continue;
        }
        const value = multiline ? (done.length > 0 ? done.join("\n") : initial) : line === "" ? initial : line;
        settle([...heading(c.good(S.done), question, (t) => t), ...gutter(value === "" ? [c.dim("(none)")] : wrapped(value.split("\n")).map(c.dim)), bar]);
        return value;
      }
      if (key.name === "backspace") line = line.slice(0, -1);
      else if (key.sequence && !key.ctrl && key.sequence.length === 1 && key.sequence >= " ") line += key.sequence;
      else if (key.sequence && key.sequence.length > 1 && !key.sequence.startsWith("\u001b")) line += key.sequence.replace(/[\r\n]/g, "");
    }
  };

  return {
    intro(version) {
      // install.sh has already shown the logo and opened the gutter.
      if (env.DAYONEKIT_INTRO === "shown") return;
      if (width() >= LOGO_MIN_WIDTH) {
        const beside: Record<number, string> = { 1: `${c.bold("DayOneKit")}  ${c.dim(version)}`, 2: TAGLINE, 4: c.dim("Rules, skills, agents and real checks, in any project") };
        write(["", ...c.logo.map((row, i) => `  ${row}    ${beside[i] ?? ""}`.trimEnd()), ""]);
      }
      write([`${c.dim(S.start)}  ${c.bold("DayOneKit setup")}  ${c.dim(version)}`, bar]);
    },
    section: (title, lines = []) => write([`${c.good(S.done)}  ${title.replace(/:$/, "")}`, ...gutter(wrapped(lines).map(labelled)), bar]),
    log(lines) {
      const shown = trimBlank(lines);
      if (shown.length > 0) write(gutter(wrapped(shown)));
    },
    warn: (text) => write([`${c.caution(S.warn)}  ${c.caution(text)}`, bar]),
    select(question, choices, { initial = 0 } = {}) {
      let index = initial;
      return ask(
        question,
        () => [...choices.map((choice, i) => (i === index ? `${c.accent(S.on)} ${choice.label}${choice.hint ? c.dim(`  ${choice.hint}`) : ""}` : c.dim(`${S.off} ${choice.label}`))), c.dim("↑↓ move · enter select")],
        (key) => {
          if (key.name === "up" || key.name === "k") index = (index - 1 + choices.length) % choices.length;
          else if (key.name === "down" || key.name === "j") index = (index + 1) % choices.length;
          else if (key.name === "return" || key.name === "enter") return index;
          return undefined;
        },
        (i) => choices[i].label,
      );
    },
    async multiselect(spec) {
      let selected = [...spec.selected];
      let cursor = 0;
      let message = "";
      const window = Math.max(5, height() - 14);
      const value = await ask(
        spec.question.replace(/ \(\[x\][^)]*\)|:$/g, ""),
        () => {
          // Every row of the list (group headings and items), then a window that keeps the cursor in view.
          const rows: { text: string; item?: number }[] = [];
          spec.items.forEach((item, i) => {
            if (item.group && item.group !== spec.items[i - 1]?.group) rows.push({ text: c.dim(item.group) });
            const box = selected.includes(item.id) ? c.good(S.checked) : c.dim(S.unchecked);
            const note = c.dim(`${item.description ? "" : item.hint ?? ""}${spec.annotate?.(item.id, selected) ?? ""}`);
            rows.push({ text: i === cursor ? `${c.accent(S.pointer)} ${box} ${c.bold(item.label)}${note}` : `  ${box} ${item.label}${note}`, item: i });
          });
          const at = rows.findIndex((row) => row.item === cursor);
          const top = Math.min(Math.max(0, at - Math.floor(window / 2)), Math.max(0, rows.length - window));
          const shown = rows.slice(top, top + window).map((row) => row.text);
          const above = top > 0 ? [c.dim(`  ↑ ${top} more`)] : [];
          const below = top + window < rows.length ? [c.dim(`  ↓ ${rows.length - top - window} more`)] : [];
          const focused = spec.items[cursor];
          const about = [focused.description ?? "", ...spec.explain(focused.id).slice(1, 2).map((line) => line.trim())].filter(Boolean).flatMap((line) => wrap(line, width() - 7)).slice(0, 3).map((line) => c.dim(`  ${line}`));
          return [...above, ...shown, ...below, "", ...about, ...(message ? [c.caution(message)] : []), c.dim(`↑↓ move · space toggle · enter continue · ${selected.length} selected`)];
        },
        (key) => {
          message = "";
          if (key.name === "up" || key.name === "k") cursor = (cursor - 1 + spec.items.length) % spec.items.length;
          else if (key.name === "down" || key.name === "j") cursor = (cursor + 1) % spec.items.length;
          else if (key.name === "space") {
            const result = spec.toggle(selected, spec.items[cursor].id);
            if ("message" in result) message = result.message;
            else selected = result.selected;
          } else if (key.name === "return" || key.name === "enter") {
            if (selected.length === 0 && spec.required) message = spec.required;
            else return spec.items.map((i) => i.id).filter((id) => selected.includes(id));
          }
          return undefined;
        },
        (ids) => `${ids.length} selected: ${ids.map((id) => spec.items.find((i) => i.id === id)?.label).join(", ")}`,
      );
      return value;
    },
    confirm(question, initial) {
      let yes = initial;
      return ask(
        question,
        () => [`${yes ? `${c.accent(S.on)} Yes` : c.dim(`${S.off} Yes`)}  ${yes ? c.dim(`${S.off} No`) : `${c.accent(S.on)} No`}`, c.dim("←→ or y/n · enter select")],
        (key) => {
          if (["left", "right", "up", "down", "tab"].includes(key.name ?? "")) yes = !yes;
          else if (key.name === "y") yes = true;
          else if (key.name === "n") yes = false;
          if (key.name === "y" || key.name === "n" || key.name === "return" || key.name === "enter") return yes;
          return undefined;
        },
        (value) => (value ? "Yes" : "No"),
      );
    },
    text: (question, initial = "") => editor(question, initial, false, []),
    lines: (question, initial, help) => editor(question, initial, true, help),
    outro(title, all) {
      // "  - Restart Claude Code:  /plugin install x" → the command on its own line, so it's easy to copy.
      const split = trimBlank(all).flatMap((line) => {
        const step = line.match(/^(\s*- .*?):  (\S.*)$/);
        return step ? [step[1], `${COMMAND_INDENT}${step[2]}`] : [line];
      });
      const isCommand = (line: string) => line.startsWith(COMMAND_INDENT);
      const lines = split.flatMap((line) => (isCommand(line) ? [line] : wrap(line, width() - 3)));
      const styled = (line: string) => (isCommand(line) ? c.accent(line) : /^Next steps\b/.test(line) ? c.bold(line) : line);
      // People copy these commands: no border or gutter around them, and no line break inside (the terminal wraps them itself).
      output.write(`${[`${c.dim(S.end)}  ${c.good("✓")} ${c.bold(title)}`, "", ...lines.map((line) => (line === "" ? "" : `   ${styled(line)}`)), ""].join("\n")}\n`);
    },
    close() {
      input.off("keypress", onKey);
      input.off("end", onEnd);
      input.setRawMode?.(false);
      output.write(`${ESC}?25h`);
      input.pause?.();
    },
  };
}

/** The lines without blank ones at the start or end. */
function trimBlank(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start++;
  while (end > start && lines[end - 1].trim() === "") end--;
  return lines.slice(start, end);
}

/** Wraps plain text at word boundaries (long words are split); continuation lines keep the line's indent. */
export function wrap(line: string, width: number): string[] {
  if (line.length <= width) return [line];
  const indent = (line.match(/^\s*(- )?/)?.[0] ?? "").replace(/-/, " ");
  const out: string[] = [];
  let rest = line;
  let prefix = "";
  while ((prefix + rest).length > width) {
    const room = width - prefix.length;
    let cut = rest.lastIndexOf(" ", room);
    if (cut <= 0) cut = room;
    out.push(prefix + rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
    prefix = indent;
  }
  if (rest) out.push(prefix + rest);
  return out;
}
