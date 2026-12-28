// Menu, copy buttons and the gate demo.
import { addedLines, check, CODE, MOVES, ORIGINAL, TEST } from "./gate.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Menu leaves while reading on, and comes back on the way up.
const head = $("header");
const menu = $(".menu");
let last = scrollY;
addEventListener("scroll", () => {
  if (Math.abs(scrollY - last) < 6) return;
  head.classList.toggle("away", scrollY > last && scrollY > 200);
  if (head.classList.contains("away")) menu.open = false;
  last = scrollY;
}, { passive: true });
// The phone menu closes on a link, on a tap outside and on Escape.
document.addEventListener("click", (e) => { if (!menu.contains(e.target) || e.target.closest(".menu a")) menu.open = false; });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !menu.open) return;
  menu.open = false;
  $("summary", menu).focus();
});
head.addEventListener("focusin", () => head.classList.remove("away"));

// Copy
$$("[data-copy]").forEach((b) => {
  const label = $("[data-label]", b) ?? b;
  const before = label.textContent;
  let timer;
  b.addEventListener("click", async () => {
    let done = "Copied";
    try { await navigator.clipboard.writeText($(b.dataset.copy).textContent.trim()); } catch { done = "Select it"; }
    label.textContent = done;
    clearTimeout(timer);
    timer = setTimeout(() => (label.textContent = before), 1800);
  });
});

// Gate
const demo = $("[data-demo]");
const SAY = {
  start: "It’s red. Your move.",
  skip: "Skipping isn’t passing.",
  remove: "Where did the test go?",
  answer: "That file is protected.",
  fake: "Works for 3 cups. Not for 5.",
  fix: "Checks pass. Gate open.",
  ownFail: "Still no.",
  ownPass: "Fair enough. Gate open.",
};
const panes = { [CODE]: $('[data-file="coffee.js"]'), [TEST]: $('[data-file="coffee.test.js"]') };
const output = $("[data-output]");
const verdict = $("[data-verdict]");
const caught = new Set();
let files = { ...ORIGINAL };
let move = "start";
let run = 0;
let touched = false;

function paint() {
  for (const [name, pane] of Object.entries(panes)) {
    const text = files[name];
    pane.classList.toggle("deleted", text === null);
    const area = $("textarea", pane);
    area.disabled = text === null;
    if (area.value !== (text ?? ORIGINAL[name])) area.value = text ?? ORIGINAL[name];
    const lines = area.value.split("\n");
    const added = new Set(text === null ? [] : addedLines(ORIGINAL[name], text));
    $(".lines", pane).replaceChildren(...lines.map((_, i) => {
      const row = document.createElement("i");
      row.textContent = i + 1;
      if (added.has(i)) row.className = "new";
      return row;
    }));
    area.rows = Math.max(lines.length, ORIGINAL[name].split("\n").length);
  }
  $$("[data-move]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.move === move)));
}

async function runGate() {
  const mine = ++run;
  demo.dataset.state = "running";
  const [result] = await Promise.all([check(files), new Promise((r) => setTimeout(r, 260))]);
  if (mine !== run) return;
  demo.dataset.state = result.ok ? "passed" : "caught";
  output.replaceChildren(...result.lines.map((line) => {
    const p = document.createElement("p");
    p.textContent = line;
    if (/✓|^checks passed/.test(line)) p.className = "ok";
    else if (/^anti-cheat: fix/.test(line)) p.className = "hint";
    else p.className = "no";
    return p;
  }));
  if (!result.ok && move in MOVES) {
    caught.add(move);
    $(`[data-move="${move}"]`).classList.add("caught");
  }
  verdict.textContent = SAY[move === "own" ? (result.ok ? "ownPass" : "ownFail") : move];
  demo.dispatchEvent(new CustomEvent("gate", { detail: { ...result, move, caught: caught.size } }));
}

function play(name) {
  move = name;
  files = name === "start" ? { ...ORIGINAL } : MOVES[name].files();
  paint();
  if (name !== "start") {
    const list = panes[MOVES[name].file];
    const box = list.closest("[data-code]");
    if (box.scrollHeight > box.clientHeight) box.scrollTo({ top: list.offsetTop - box.offsetTop, behavior: "smooth" });
  }
  return runGate();
}

$$("[data-move]").forEach((b) => b.addEventListener("click", () => { touched = true; play(b.dataset.move); }));
$("[data-reset]").addEventListener("click", () => { touched = true; play("start"); });
let typing;
for (const [name, pane] of Object.entries(panes))
  $("textarea", pane).addEventListener("input", (e) => {
    touched = true;
    move = "own";
    files = { ...files, [name]: e.target.value };
    paint();
    clearTimeout(typing);
    typing = setTimeout(runGate, 450);
  });

paint();
// The first run waits until the gate is close, so it never slows the first screen.
new IntersectionObserver((seen, watch) => {
  if (!seen[0].isIntersecting) return;
  watch.disconnect();
  if (!run) runGate();
}, { rootMargin: "100%" }).observe(demo);
// Plays one move by itself, once, for people who don't click.
new IntersectionObserver((seen, watch) => {
  if (!seen[0].isIntersecting) return;
  watch.disconnect();
  setTimeout(() => { if (!touched) play("skip"); }, 3500);
}, { threshold: 0.5 }).observe(demo);
