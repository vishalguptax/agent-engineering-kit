// The homepage's motion: the figure that acts out the workflow, and squares that fall into place as they come into view.
import { fieldSvg } from "/squares.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const spread = (range) => `${((Math.random() - 0.5) * range).toFixed(1)}px`;

// ---------- squares that fall into place ----------

for (const rect of document.querySelectorAll("main svg[data-icon] rect")) {
  rect.style.cssText = `--x:${spread(70)};--y:${spread(70)};--d:${Math.floor(Math.random() * 320)}`;
}
document.querySelectorAll(".belt").forEach((belt, n) => {
  belt.innerHTML = Array.from({ length: 12 }, (_, i) => `<b style="--d:${n * 1100 + i * 75}"></b>`).join("");
});
const field = document.getElementById("field");
field.innerHTML = fieldSvg((s) => ` style="--x:${spread(160)};--y:${(40 + Math.random() * 90).toFixed(0)}px;--d:${Math.floor(s.progress * 600)}"`);

const terminal = document.querySelector(".term");
[...terminal.children].forEach((line, i) => line.style.setProperty("--i", i));

const appear = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("go");
    appear.unobserve(entry.target);
  }
}, { threshold: 0.25 });
for (const el of document.querySelectorAll("main svg[data-icon], #field, .belt, .term")) appear.observe(el);

// ---------- the figure ----------

const GRID = 25;
const canvas = document.getElementById("fig");
const ctx = canvas.getContext("2d");

const line = (g, width, ...points) => {
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const drawTick = (g) => line(g, 4, [4.5, 13.5], [10, 19], [20.5, 6.5]);
const SHAPES = {
  tick: drawTick,
  verify: drawTick,
  plan: (g) => [5, 11, 17].forEach((y, i) => { g.fillRect(4, y, 3, 3); g.fillRect(10, y, [11, 8, 10][i], 3); }),
  build: (g) => [[4, 16], [10, 16], [16, 16], [10, 10], [16, 10], [16, 4]].forEach(([x, y]) => g.fillRect(x, y, 5, 5)),
  simplify: (g) => g.fillRect(9, 9, 7, 7),
  review: (g) => {
    g.lineWidth = 3;
    g.beginPath();
    g.arc(10.5, 10.5, 6, 0, 7);
    g.stroke();
    line(g, 3.6, [15, 15], [21, 21]);
  },
  ship: (g) => {
    line(g, 3.6, [12.5, 22], [12.5, 5]);
    line(g, 3.6, [5, 12], [12.5, 4.5], [20, 12]);
  },
};
const isGreen = (name) => name === "tick" || name === "verify";

/** Draws a shape small, then samples it into the grid cells it covers. */
function cellsOf(draw) {
  const scale = 8;
  const small = document.createElement("canvas");
  small.width = small.height = GRID * scale;
  const g = small.getContext("2d");
  g.scale(scale, scale);
  draw(g);
  const { data } = g.getImageData(0, 0, small.width, small.height);
  const at = (cell) => Math.floor((cell + 0.5) * scale);
  const cells = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (data[(at(y) * small.width + at(x)) * 4 + 3] > 127) cells.push([x, y]);
  return cells;
}
const cells = Object.fromEntries(Object.entries(SHAPES).map(([name, draw]) => [name, cellsOf(draw)]));
const count = Math.max(...Object.values(cells).map((c) => c.length));
const squares = Array.from({ length: count }, () => ({ x: Math.random() * GRID, y: Math.random() * GRID, vx: 0, vy: 0, angle: Math.random() * 3, toX: 0, toY: 0, wait: 0 }));

let size = 0;
let shape = "";
let heat = 0; // 0 is ink, 1 is green
let frame = 0;
let pointer = null;
let colors;

function readColors() {
  const probe = document.createElement("i");
  canvas.after(probe);
  const rgb = (name) => {
    probe.style.color = `var(${name})`;
    return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
  };
  colors = { ink: rgb("--ink"), pen: rgb("--pen"), dot: rgb("--dot") };
  probe.remove();
}

/** The dots behind the squares never move, so they are drawn once and copied into each frame. */
const dots = document.createElement("canvas");
function drawDots() {
  const unit = size / GRID;
  dots.width = canvas.width;
  dots.height = canvas.height;
  const g = dots.getContext("2d");
  g.setTransform(ctx.getTransform());
  g.fillStyle = `rgb(${colors.dot})`;
  for (let y = -5; y < GRID + 5; y++) {
    for (let x = -5; x < GRID + 5; x++) {
      const fade = 1 - (Math.hypot(x - 12, y - 12) - 5) / 11;
      if (fade <= 0) continue;
      g.globalAlpha = Math.min(1, fade);
      g.fillRect((x + 0.5) * unit - 1, (y + 0.5) * unit - 1, 2, 2);
    }
  }
}

function paint() {
  const unit = size / GRID;
  ctx.save();
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (dots.width && dots.height) ctx.drawImage(dots, 0, 0);
  ctx.restore();
  ctx.fillStyle = `rgb(${colors.ink.map((c, i) => Math.round(c + (colors.pen[i] - c) * heat))})`;
  const side = unit * 0.74;
  for (const s of squares) {
    ctx.save();
    ctx.translate((s.x + 0.5) * unit, (s.y + 0.5) * unit);
    ctx.rotate(s.angle);
    ctx.fillRect(-side / 2, -side / 2, side, side);
    ctx.restore();
  }
}

/** One animation frame. It asks for the next one only while something still moves. */
function step() {
  let busy = false;
  const target = isGreen(shape) ? 1 : 0;
  heat += (target - heat) * 0.08;
  if (Math.abs(target - heat) > 0.01) busy = true;
  else heat = target;
  for (const s of squares) {
    if (s.wait-- > 0) {
      busy = true;
      continue;
    }
    let ax = (s.toX - s.x) * 0.07;
    let ay = (s.toY - s.y) * 0.07;
    if (pointer) {
      const dx = s.x - pointer[0];
      const dy = s.y - pointer[1];
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < 4) {
        const push = (4 - distance) * 0.09;
        ax += (dx / distance) * push;
        ay += (dy / distance) * push;
      }
    }
    s.vx = (s.vx + ax) * 0.74;
    s.vy = (s.vy + ay) * 0.74;
    s.x += s.vx;
    s.y += s.vy;
    s.angle *= 0.88;
    if (Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.angle) > 0.004) busy = true;
  }
  paint();
  frame = busy && onScreen ? requestAnimationFrame(step) : 0;
}
const wake = () => {
  if (!still && !frame && size && onScreen) frame = requestAnimationFrame(step);
};

function show(name, delay = 0) {
  if (name === shape) return;
  shape = name;
  // Keep squares near where they are: match both lists by diagonal order.
  const diagonal = (a, b) => a[0] + a[1] * 0.6 - b[0] - b[1] * 0.6;
  const targets = [...cells[name]].sort(diagonal);
  [...squares].sort((a, b) => diagonal([a.x, a.y], [b.x, b.y])).forEach((s, i) => {
    [s.toX, s.toY] = targets[Math.floor((i * targets.length) / count)];
    s.wait = delay + Math.floor(Math.random() * 12);
    if (still) Object.assign(s, { x: s.toX, y: s.toY, angle: 0, wait: 0 });
  });
  if (still) {
    heat = isGreen(name) ? 1 : 0;
    if (size) paint();
  } else wake();
}

let onScreen = true;
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  wake();
}).observe(canvas);

readColors();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  readColors();
  if (!size) return;
  drawDots();
  paint();
});
new ResizeObserver(() => {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const { clientWidth: width, clientHeight: height } = canvas;
  size = Math.min(width, height) / (innerWidth > 800 ? 1.34 : 1.12);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, ((width - size) / 2) * ratio, ((height - size) / 2) * ratio);
  drawDots();
  paint();
  wake();
}).observe(canvas);
if (!still) {
  canvas.addEventListener("pointermove", (e) => {
    const box = canvas.getBoundingClientRect();
    const unit = size / GRID;
    pointer = [(e.clientX - box.left - (box.width - size) / 2) / unit - 0.5, (e.clientY - box.top - (box.height - size) / 2) / unit - 0.5];
    wake();
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = null;
    wake();
  });
}

// ---------- which shape to show ----------

const STEPS = ["plan", "build", "verify", "simplify", "review", "ship"];
const parts = [...document.querySelectorAll("[data-shape]")];
const buttons = document.getElementById("steps");
buttons.innerHTML = STEPS.map((name) => `<button type="button" data-step="${name}" aria-pressed="false">${name[0].toUpperCase()}${name.slice(1)}</button>`).join("");
const mark = (name) => [...buttons.children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.step === name));

let intro = 0;
let playing = false;
const stopIntro = () => {
  clearInterval(intro);
  playing = false;
};
buttons.addEventListener("click", (e) => {
  const name = e.target.dataset.step;
  if (!name) return;
  stopIntro();
  show(name);
  mark(name);
});

function followScroll(delay) {
  const line = innerHeight * (innerWidth > 800 ? 0.5 : 0.68);
  const now = parts.filter((part) => part.getBoundingClientRect().top <= line).at(-1) ?? parts[0];
  for (const part of parts) part.classList.toggle("on", part === now);
  show(now.dataset.shape, delay);
}
addEventListener("scroll", () => {
  if (scrollY < 60 && playing) return;
  stopIntro();
  followScroll(0);
  mark(shape);
}, { passive: true });

// The figure plays the workflow once (under 5 seconds), then rests on the tick.
followScroll(30);
if (!still && scrollY < 60) {
  playing = true;
  intro = setTimeout(() => {
    let i = 0;
    intro = setInterval(() => {
      const name = STEPS[i++] ?? "tick";
      show(name);
      mark(name);
      if (name === "tick") stopIntro();
    }, 680);
  }, 1400);
}
