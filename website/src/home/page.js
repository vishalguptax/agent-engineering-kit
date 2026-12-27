import { AGENTS, LENSES } from "./art.js";
import { STEPS } from "./steps.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px)");
const clamp = (n) => Math.min(1, Math.max(0, n));
/** How far p has come between a and b, from 0 to 1. */
const part = (p, a, b) => clamp((p - a) / (b - a));
const soft = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

// ---- Voyage: line work becomes steel, is checked, trimmed, reviewed, and leaves.
const ends = [...STEPS.slice(1).map((s) => s[2]), 1];
const voyage = $(".voyage");
const site = $("#yard");
const art = $("#yard-art");
const head = $("header");
const hull = $("#hull-move");
const parts = $$(".part", hull).map((el) => [el, Number(el.dataset.at)]);
const extras = $$(".extra-part", hull);
const stations = $$(".stations .tick", hull);
const lensCuts = $$("#lens circle", hull);
const lenses = $$(".lens", hull);
const buttons = $$(".steps button");
let step = -1;

let closeUp = 1;
function measure() {
  const box = art.getBoundingClientRect();
  const room = box.bottom - site.getBoundingClientRect().top - ($(".acts").getBoundingClientRect().bottom - voyage.getBoundingClientRect().top) - 34;
  closeUp = Math.min(1.45, Math.max(1, room / 295 / Math.min(box.width / 1600, box.height / 620)));
}
measure();

// The work lamp follows the pointer. Left alone, or on a touch screen, it goes slowly along the ship.
const lit = $(".lit", hull);
{
  const spot = $(".spot", hull);
  const at = { x: 1050, y: 130 };
  let pointer = null;
  let moved = -1e9;
  let running = false;
  const place = () => {
    spot.setAttribute("cx", at.x.toFixed(1));
    spot.setAttribute("cy", at.y.toFixed(1));
    $(".pool", lit).setAttribute("cx", at.x.toFixed(1));
    $(".ray", lit).setAttribute("d", `M${(at.x + 214).toFixed(1)} -620h22L${(at.x + 190).toFixed(1)} ${at.y.toFixed(1)}A190 190 0 0 1 ${(at.x - 190).toFixed(1)} ${at.y.toFixed(1)}Z`);
  };
  const shine = (t) => {
    if (Number(lit.style.opacity || 1) === 0 || document.hidden) { running = false; return; }
    const inverse = hull.getScreenCTM().inverse();
    const point = (x, y) => new DOMPoint(x, y).matrixTransform(inverse);
    let to;
    if (pointer && t - moved < 5000) to = point(...pointer);
    else {
      const left = Math.max(60, point(0, 0).x + 120);
      const right = Math.min(1340, point(innerWidth, 0).x - 120);
      to = { x: mix(left, right, 0.5 + 0.5 * Math.sin(t / 3600)), y: 150 };
    }
    at.x += (to.x - at.x) * 0.09;
    at.y += (Math.min(280, Math.max(20, to.y)) - at.y) * 0.09;
    place();
    requestAnimationFrame(shine);
  };
  const wake = () => { if (!running && !still.matches) { running = true; requestAnimationFrame(shine); } };
  voyage.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { pointer = [e.clientX, e.clientY]; moved = performance.now(); } });
  addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", wake);
  place();
  wake();
}

function camera(p) {
  if (!narrow.matches) {
    // The hero starts close to the bow, as near as the buttons allow, and steps back for the plan.
    const zoom = mix(closeUp, 1, soft(part(p, 0.04, 0.2)));
    const w = 1600 / zoom;
    return `${((1540 - w) * part(zoom, 1, closeUp > 1 ? closeUp : 2)).toFixed(1)} ${(620 - 620 / zoom).toFixed(1)} ${w.toFixed(1)} ${(620 / zoom).toFixed(1)}`;
  }
  // On a phone the camera follows the work along the ship, then steps back to show all of it.
  const near = 700;
  const x = p < 0.29 ? mix(820, 60, soft(part(p, 0.1, 0.28))) : mix(60, 820, soft(part(p, 0.31, 0.48)));
  const back = soft(part(p, 0.49, 0.54));
  return `${mix(x, 80, back).toFixed(1)} ${mix(170, -20, back).toFixed(1)} ${mix(near, 1440, back).toFixed(1)} ${mix(450, 900, back).toFixed(1)}`;
}

function sail(raw) {
  const p = still.matches ? (raw < 0.17 ? 0 : [0.25, 0.51, 0.625, 0.7, 0.805, 0.93][ends.findIndex((e) => raw <= e)]) : raw;
  const now = Math.max(0, STEPS.findLastIndex((s) => p >= s[2]));
  site.classList.toggle("planning", p < 0.31);
  site.classList.toggle("built", p >= 0.41);
  site.classList.toggle("simplifying", p >= 0.645);
  site.classList.toggle("sailing", p >= 0.87);
  $(".legend").classList.toggle("on", p >= 0.17);
  head.classList.toggle("over", raw < 0.31);
  head.classList.toggle("solid", raw >= 0.31);
  $(".paper").style.opacity = 1 - part(p, 0.28, 0.36);
  art.setAttribute("viewBox", camera(p));

  const leave = still.matches ? 0 : part(p, 0.91, 1);
  const place = `translate(${(100 + leave * leave * 1700).toFixed(1)} 250)`;
  hull.setAttribute("transform", place);
  $("#wake").setAttribute("transform", place);
  $(".drawing", hull).style.opacity = p >= 0.3 ? 1 - part(p, 0.44, 0.5) : "";
  lit.style.opacity = 1 - part(p, 0.1, 0.2);
  $(".notes", hull).style.opacity = 1 - part(p, 0.13, 0.2);
  for (const [el, i] of parts) {
    const t = part(p, 0.285 + i * 0.0105, 0.325 + i * 0.0105);
    el.style.opacity = clamp(t * 1.8);
    el.setAttribute("transform", `translate(0 ${(-70 * (1 - soft(t))).toFixed(1)})`);
  }

  const scan = part(p, 0.53, 0.625);
  $(".scanner", hull).setAttribute("transform", `translate(${(-20 + scan * 1440).toFixed(1)} 0)`);
  $(".scanner", hull).style.opacity = scan > 0 && scan < 1 ? 1 : 0;
  $(".stations", hull).style.opacity = part(p, 0.5, 0.53) * (1 - part(p, 0.85, 0.88));
  stations.forEach((el, i) => el.classList.toggle("hit", -20 + scan * 1440 > 250 + i * 310));

  extras.forEach((el, i) => {
    const t = part(p, 0.68 + i * 0.012, 0.715 + i * 0.012);
    el.style.opacity = part(p, 0.47, 0.5) * (1 - t);
    el.setAttribute("transform", `translate(0 ${(-soft(t) * 80).toFixed(1)})`);
  });

  const look = part(p, 0.745, 0.78) * (1 - part(p, 0.85, 0.875));
  $(".xray", hull).style.opacity = look;
  const drift = part(p, 0.745, 0.87);
  LENSES.forEach(([x, y], i) => {
    const at = `translate(${(x - 45 + drift * 90).toFixed(1)} ${(y - Math.sin(drift * Math.PI) * 16).toFixed(1)})`;
    lensCuts[i].setAttribute("transform", at);
    lenses[i].setAttribute("transform", at);
  });
  $(".sea", art).style.opacity = soft(part(p, 0.87, 0.91));

  buttons.forEach((b, i) => {
    b.style.setProperty("--p", part(p, STEPS[i][2], ends[i]).toFixed(3));
    b.setAttribute("aria-pressed", String(i === now));
  });
  if (now !== step) $("#step-text").textContent = STEPS[(step = now)][1];
}
const TARGET = [0.24, 0.51, 0.615, 0.675, 0.805, 0.925];
buttons.forEach((b, i) => b.addEventListener("click", () => {
  scrollTo({ top: voyage.offsetTop + TARGET[i] * (voyage.offsetHeight - innerHeight), behavior: still.matches ? "auto" : "smooth" });
}));

// ---- Gate: the ship waits, and goes through when the checks pass.
const caller = $("#caller");
const gateScene = $("#lock");
let arrived = 0;
let through = 0;
let trip;
const placeCaller = () => caller.setAttribute("transform", `translate(${(-1000 + arrived * 1136 + through * 1750).toFixed(1)} 0)`);
function goThrough(on) {
  gateScene.classList.toggle("open", on);
  cancelAnimationFrame(trip);
  if (still.matches || !on) { through = 0; placeCaller(); return; }
  const start = performance.now() + 1100;
  (function move(t) {
    const k = clamp((t - start) / 5200);
    through = k * k * (2 - k);
    placeCaller();
    if (k < 1) trip = requestAnimationFrame(move);
  })(performance.now());
}

// ---- Survey: the camera goes to what each agent looks at.
const sheet = $("#survey");
const list = $("#agent-list");
const marks = $$(".mark", sheet);
const agents = $$("button", list);
let picked = false;
let agent = -1;
let view = null;
let flight;
function frame([x, y, w, h]) {
  // The wanted area always fits, whatever the shape of the picture.
  const shape = sheet.clientWidth / sheet.clientHeight;
  const wide = Math.max(w, h * shape);
  return [x + (w - wide) / 2, y + (h - wide / shape) / 2, wide, wide / shape];
}
const setView = (v) => { view = v; sheet.setAttribute("viewBox", v.map((n) => n.toFixed(1)).join(" ")); };
function survey_(n, jump) {
  if (n === agent && !jump) return;
  agent = n;
  agents.forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
  marks.forEach((m, i) => m.classList.toggle("on", i === n));
  const to = frame(AGENTS[n].see);
  cancelAnimationFrame(flight);
  if (jump || still.matches || !view) return setView(to);
  const from = view;
  const start = performance.now();
  (function fly(t) {
    const k = clamp((t - start) / 850);
    const e = 1 - (1 - k) ** 4;
    setView(from.map((v, i) => mix(v, to[i], e)));
    if (k < 1) flight = requestAnimationFrame(fly);
  })(start);
}
agents.forEach((b, i) => b.addEventListener("click", () => { picked = true; survey_(i); }));
survey_(1, true);

// ---- Tools
const stack = $("#stack");
const boxes = [...stack.children];
function load(p) {
  const at = p * (boxes.length + 4);
  boxes.forEach((el, i) => {
    const t = soft(clamp((at - i) / 4));
    el.style.opacity = t;
    el.style.transform = t < 1 ? `translateY(${(-34 * (1 - t)).toFixed(1)}px)` : "";
  });
}

// ---- Factory
const plant = $("#factory-art");
const live = $$(".live", plant);
const specTicks = $$(".spec .yes", plant);
const proofTicks = $$(".proof .yes", plant);
function produce(p) {
  specTicks.forEach((el, i) => el.classList.toggle("hit", p > 0.06 + i * 0.07));
  live[0].style.strokeDashoffset = 1 - part(p, 0.24, 0.36);
  const grown = part(p, 0.36, 0.7);
  $("#grown-cut").setAttribute("width", (grown * 268).toFixed(1));
  $(".hoist", plant).setAttribute("transform", `translate(${(470 + grown * 260).toFixed(1)} 0)`);
  live[1].style.strokeDashoffset = 1 - part(p, 0.7, 0.82);
  $(".proof", plant).style.opacity = p > 0.8 ? 1 : 0.25;
  proofTicks.forEach((el, i) => el.classList.toggle("hit", p > 0.84 + i * 0.06));
}

// ---- One scroll handler for every scene
/** 0 when the element's top is at `from` of the window's height, 1 when it has reached `to`. */
const passed = (el, from, to) => clamp((from - el.getBoundingClientRect().top / innerHeight) / (from - to));
const near = (el) => { const r = el.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; };
const end = $("#end");
const done = still.matches ? 1 : null;
function draw() {
  const v = voyage.getBoundingClientRect();
  // A jump can skip the end of the voyage, so finish it once before leaving it alone.
  if (v.bottom > -50 || !head.classList.contains("solid")) sail(clamp(-v.top / (v.height - innerHeight)));
  if (near(gateScene)) { arrived = done ?? soft(passed(gateScene, 0.95, 0.3)); placeCaller(); }
  if (near(sheet) && !picked && !still.matches) survey_(Math.min(7, Math.floor(passed(sheet, 0.5, 0) * 8)));
  if (near(plant)) produce(done ?? passed(plant, 0.75, 0.2));
  if (near(stack)) load(done ?? passed(stack, 0.92, 0.45));
  if (near(end)) {
    const left = document.documentElement.scrollHeight - innerHeight - scrollY;
    const p = done ?? clamp(1 - left / (end.offsetHeight + 200));
    const x = narrow.matches ? mix(720, 860, p) : mix(560, 1130, p);
    $("#leaving").setAttribute("transform", `translate(${x.toFixed(1)} 170) scale(${mix(0.5, 0.2, p).toFixed(3)})`);
  }
}
let queued = false;
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
addEventListener("scroll", ask, { passive: true });
addEventListener("resize", () => { measure(); survey_(agent, true); ask(); });
draw();
site.classList.add("drawn");

$("[data-demo]").addEventListener("gate", (e) => goThrough(e.detail.ok));
