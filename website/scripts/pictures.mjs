// Draws the share image of every page, the icons and the README banners, with the homepage's own ship.
// node scripts/pictures.mjs            what is missing
// node scripts/pictures.mjs --all      everything, and the README banners
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findChrome, PAGES } from "../../scripts/build-site.mjs";
import { defs, yard } from "../src/home/art.js";

const WEBSITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WEBSITE, "public");
const css = readFileSync(path.join(WEBSITE, "src/home/home.css"), "utf8").replace(/url\(\/fonts\//g, `url(${pathToFileURL(path.join(PUBLIC, "fonts")).href}/`);
const TICK = '<g transform="rotate(-45 12 12)"><path d="M3.8 5.8H7.2V11.2H3.8Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 13H23V18H3Z"/></g>';
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** The ship on the slip with the work lamp on its bow, under a line of text. */
function ship({ width, height, title, view, light, sizes: [left, top, name, gap, size], scale = 1 }) {
  const x = 1130;
  const y = 150;
  const art = yard()
    .replace(/<g id="hull-move"[^>]*>/, '<g id="hull-move" transform="translate(100 250)">')
    .replace(/<(circle|ellipse)([^>]*class="spot"[^>]*)>/, (_, tag, rest) => `<${tag}${rest.replace(/ c[xy]="[^"]*"| r="[^"]*"/g, "").replace(/\/$/, "")} cx="${x}" cy="${y}" r="300"/>`);
  return `<!doctype html><html lang="en" data-theme="${light ? "light" : "dark"}"><head><meta charset="utf-8"><style>${css}
html, body { margin: 0; overflow: hidden; }
body { position: relative; width: ${width}px; height: ${height}px; zoom: ${scale}; background: ${light ? "#f5f7f9" : "#0a0c10"}; color: ${light ? "#10151d" : "#fff"}; }
* { animation: none !important; }
.brand { position: absolute; left: ${left}px; top: ${top}px; display: flex; align-items: center; gap: .45em; font-size: ${name}px; font-weight: 600; letter-spacing: -.025em; } .brand svg { width: 1.2em; fill: currentColor; }
h1 { position: absolute; left: ${left}px; top: ${top + gap}px; max-width: ${width - left * 2}px; font-size: ${size}px; line-height: 1.04; letter-spacing: -.045em; text-wrap: balance; }
.yard { position: static; height: auto; } #pic { position: absolute; left: 0; bottom: 0; width: ${width}px; height: ${height}px; overflow: visible; }
.part, .whole, .extras, .xray, .scanner, .stations, .sea, .notes { display: none; }
.yard .drawing { color: ${light ? "#33455e" : "#aab4c2"}; } .slip { stroke: ${light ? "#9aa5b2" : "#59626e"} !important; }${light ? " .air { display: none; }" : ""}
</style></head><body>${defs}<div class="yard"><svg id="pic" viewBox="${view}">${art}</svg></div>
<div class="brand"><svg viewBox="0 0 24 24">${TICK}</svg>Agent Engineering Kit</div><h1>${title}</h1>
<script>const ray = document.querySelector(".ray"), pool = document.querySelector(".pool"); pool?.setAttribute("cx", ${x}); ray?.setAttribute("d", "M${x + 150} -620h26L${x + 215} ${y}A215 215 0 0 1 ${x - 215} ${y}Z");</script></body></html>`;
}

/** Icons of 180px and up are home-screen icons, which platforms show on an opaque square. */
function icon(size) {
  const square = size >= 180;
  const inner = Math.round(size * (square ? 0.66 : 1));
  return `<!doctype html><style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden;display:grid;place-items:center;background:${square ? "#0a0c10" : "transparent"};color:#fff}svg{width:${inner}px;height:${inner}px;display:block}</style>${square ? `<svg viewBox="0 0 24 24" fill="currentColor">${TICK}</svg>` : readFileSync(path.join(PUBLIC, "favicon.svg"), "utf8")}`;
}

function shoot(chrome, { html, out, width, height }) {
  const dir = mkdtempSync(path.join(tmpdir(), "aek-picture-"));
  writeFileSync(path.join(dir, "page.html"), html);
  const shot = path.join(dir, "shot.png");
  const args = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--default-background-color=00000000", "--force-device-scale-factor=1", `--user-data-dir=${dir}`, `--window-size=${width},${height}`, "--virtual-time-budget=2000", `--screenshot=${shot}`, pathToFileURL(path.join(dir, "page.html")).href];
  return new Promise((resolve, reject) => {
    const child = spawn(chrome, args, { stdio: "ignore", timeout: 60000 });
    child.on("error", reject);
    child.on("exit", (code) => {
      try {
        if (code !== 0 || !existsSync(shot)) throw new Error(`${path.basename(out)}: Chrome failed (${code})`);
        mkdirSync(path.dirname(out), { recursive: true });
        copyFileSync(shot, out);
        resolve();
      } catch (err) {
        reject(err);
      } finally {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
      }
    });
  });
}

const all = process.argv.includes("--all");
const jobs = [
  ...PAGES.filter((page) => page.og).map((page) => ({
    html: () => ship({ width: 1200, height: 630, title: escape(page.ogTitle), view: "180 -62 1350 709", sizes: [60, 50, 30, 62, page.ogTitle.length > 44 ? 60 : 74] }),
    out: path.join(PUBLIC, "og", `${page.og}.png`), width: 1200, height: 630,
  })),
  ...[["favicon-32", 32], ["apple-touch-icon", 180], ["icon-192", 192], ["icon-512", 512]].map(([name, size]) => ({ html: () => icon(size), out: path.join(PUBLIC, `${name}.png`), width: size, height: size })),
  ...(all ? [false, true] : []).map((light) => ({
    html: () => ship({ width: 1280, height: 400, scale: 2, light, title: "The complete setup<br>for AI coding agents.", view: "-292 13 1832 572", sizes: [64, 36, 24, 42, 50] }),
    out: path.join(WEBSITE, "../.github/assets", `banner-${light ? "light" : "dark"}.png`), width: 2560, height: 800,
  })),
].filter((job) => all || !existsSync(job.out));

if (jobs.length) {
  const chrome = findChrome();
  if (!chrome) throw new Error("Chrome not found (set CHROME_PATH): the pages need their share images");
  const queue = [...jobs];
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job; (job = queue.shift()); ) await shoot(chrome, { ...job, html: job.html() });
  }));
}
console.log(`drew ${jobs.length} pictures`);
