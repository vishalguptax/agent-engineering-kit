// Draws the share image of every page, the icons, the README banners and GitHub's social preview, with the homepage's own ship.
// node scripts/pictures.mjs            what is missing
// node scripts/pictures.mjs --all      everything, the README banners and GitHub's social preview
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findChrome, PAGES } from "../../scripts/build-site.mjs";
import { defs, yard } from "../src/home/art.js";

const WEBSITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WEBSITE, "public");
const css = readFileSync(path.join(WEBSITE, "src/home/home.css"), "utf8").replace(/url\(\/fonts\//g, `url(${pathToFileURL(path.join(PUBLIC, "fonts")).href}/`);
const MARK = '<path fill-rule="evenodd" d="M4 2H16A14 14 0 0 1 16 30H4ZM14 26H20V6H15L8 10.5V15.5L14 12Z"/>';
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
<div class="brand"><svg viewBox="0 0 32 32">${MARK}</svg>DayOneKit</div><h1>${title}</h1>
<script>const ray = document.querySelector(".ray"), pool = document.querySelector(".pool"); pool?.setAttribute("cx", ${x}); ray?.setAttribute("d", "M${x + 150} -620h26L${x + 215} ${y}A215 215 0 0 1 ${x - 215} ${y}Z");</script></body></html>`;
}

/**
 * Icons of 180px and up are home-screen icons, which platforms show on an opaque square. They are drawn on a canvas,
 * because Chrome leaves out part of the page when it takes a screenshot this small.
 */
function drawIcon(chrome, { size, out }) {
  const svg = size >= 180
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#0a0c10" d="M0 0H24V24H0Z"/><g fill="#fff" transform="translate(4 4) scale(.5)">${MARK}</g></svg>`
    : readFileSync(path.join(PUBLIC, "favicon.svg"), "utf8");
  const dir = mkdtempSync(path.join(tmpdir(), "dayonekit-icon-"));
  try {
    writeFileSync(path.join(dir, "page.html"), `<!doctype html><canvas width="${size}" height="${size}"></canvas><script>const image = new Image(); image.onload = () => { const canvas = document.querySelector("canvas"); canvas.getContext("2d").drawImage(image, 0, 0, ${size}, ${size}); document.body.textContent = canvas.toDataURL(); }; image.src = "data:image/svg+xml," + encodeURIComponent(${JSON.stringify(svg).replace(/</g, "\\u003c")});</script>`);
    const { stdout } = spawnSync(chrome, ["--headless=new", "--disable-gpu", `--user-data-dir=${dir}`, "--virtual-time-budget=2000", "--dump-dom", pathToFileURL(path.join(dir, "page.html")).href], { encoding: "utf8", timeout: 60000 });
    const png = stdout?.match(/data:image\/png;base64,([^<]+)/)?.[1];
    if (!png) throw new Error(`${path.basename(out)}: Chrome drew nothing`);
    writeFileSync(out, Buffer.from(png, "base64"));
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

function shoot(chrome, { html, out, width, height }) {
  const dir = mkdtempSync(path.join(tmpdir(), "dayonekit-picture-"));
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
  ...(all ? [false, true] : []).map((light) => ({
    html: () => ship({ width: 1280, height: 400, scale: 2, light, title: "One shared setup<br>for every AI coding agent.", view: "-292 13 1832 572", sizes: [64, 36, 24, 42, 50] }),
    out: path.join(WEBSITE, "../.github/assets", `banner-${light ? "light" : "dark"}.png`), width: 2560, height: 800,
  })),
  // GitHub's social preview: uploaded by hand in the repository's settings.
  ...(all ? [{
    html: () => ship({ width: 1280, height: 640, title: "One shared setup<br>for every AI coding agent.", view: "180 -62 1350 675", sizes: [64, 50, 32, 62, 66] }),
    out: path.join(WEBSITE, "../.github/assets/social-preview.png"), width: 1280, height: 640,
  }] : []),
].filter((job) => all || !existsSync(job.out));

const icons = [["favicon-32", 32], ["apple-touch-icon", 180], ["icon-192", 192], ["icon-512", 512]].map(([name, size]) => ({ size, out: path.join(PUBLIC, `${name}.png`) })).filter((icon) => all || !existsSync(icon.out));

if (jobs.length || icons.length) {
  const chrome = findChrome();
  if (!chrome) throw new Error("Chrome not found (set CHROME_PATH): the pages need their share images");
  for (const icon of icons) drawIcon(chrome, icon);
  const queue = [...jobs];
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job; (job = queue.shift()); ) await shoot(chrome, { ...job, html: job.html() });
  }));
}
console.log(`drew ${jobs.length + icons.length} pictures`);
