#!/usr/bin/env node
// Builds the static site in site/ in place. The committed HTML is always complete; this script rewrites the
// regions marked <!-- bake:NAME --> and the [data-bake] numbers from the repo's own files (tool profiles, kit
// manifest, CHANGELOG, rules) and from live numbers (GitHub stars, npm downloads and version). A failed fetch
// keeps the last value from scripts/live-numbers.json. It also writes sitemap.xml, robots.txt, llms.txt and
// (with Chrome) the Open Graph images and icon PNGs. No dependencies.
//
// node scripts/build-site.mjs            full build
// node scripts/build-site.mjs --offline  no network and no Chrome: last numbers, existing images

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadManifest } from "../installer/dist/core/manifest.js";
import { planInstall } from "../installer/dist/core/plan.js";
import { presetSelection } from "../installer/dist/core/resolve.js";
import { projectTarget } from "../installer/dist/core/target.js";
import { capabilitiesOf } from "../installer/dist/tools/capabilities.js";
import { TOOL_PROFILES } from "../installer/dist/tools/profiles.js";
import { FIELD, fieldSvg, iconSvg } from "../site/squares.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "site");
const LIVE_FILE = path.join(ROOT, "scripts", "live-numbers.json");
const REPO = "vishalguptax/dayonekit";
const PACKAGE = "dayonekit";
const GITHUB = `https://github.com/${REPO}`;
const NPM = `https://www.npmjs.com/package/${PACKAGE}`;
export const SITE_URL = "https://agentengineeringkit.vishalg.in";
const INSTALL_PROMPT = `Install DayOneKit in this project. Read and follow ${SITE_URL}/install.md and ask me before anything that changes my files.`;
const AUTHOR = { "@type": "Person", name: "Vishal Gupta", url: "https://vishalg.in" };

// ---------- per-tool setup pages ----------

// Page text (titles, descriptions, FAQs, per-tool search terms) lives in site-content.json; the logic stays here.
const CONTENT = JSON.parse(readFileSync(path.join(ROOT, "scripts", "site-content.json"), "utf8"));

// Each tool's page is titled for what people search for that tool ("Cursor rules", "Copilot instructions", "GEMINI.md", …),
// and says only what the installer really does for it.
const SETUP_KEYWORDS = CONTENT.setupKeywords;

const setupName = (tool) => SETUP_KEYWORDS[tool.id]?.name ?? tool.name;

function setupDescription(tool) {
  const caps = capabilitiesOf(tool);
  const name = setupName(tool);
  const parts = [];
  if (caps.rules.state === "yes") parts.push(SETUP_KEYWORDS[tool.id].rules);
  if (caps.agents.state === "yes") parts.push("review subagents");
  if (caps.skills.state === "yes") parts.push("workflow skills");
  if (caps.format.state === "yes") parts.push("a format-on-edit hook");
  if (caps.secretGuard.state === "yes") parts.push("a .env guard");
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  const long = `Set up ${name} to ship clean code: ${list}, in its own format, from one npx command. Preview every change first.`;
  const short = `Set up ${name} to ship clean code: ${list}, from one npx command.`;
  return long.length <= 155 ? long : short.length <= 155 ? short : `${name}: ${list}, set up from one npx command.`;
}

/** A direct answer first, then the installer's own explanation. */
function answer(cap, yes) {
  const lead = { yes, reference: "Not as separate agents:", note: "Not from the project files:", none: "No." }[cap.state];
  return `${lead} ${cap.detail}`;
}

/** What the tool gets, as the questions people search for. The page shows these as its first section. */
function setupFaq(tool) {
  const caps = capabilitiesOf(tool);
  const name = setupName(tool);
  return [
    { cap: "rules", q: `Does ${name} read AGENTS.md?`, a: answer(caps.rules, "Yes.") },
    { cap: "skills", q: `Does ${name} support skills?`, a: answer(caps.skills, "Yes.") },
    { cap: "agents", q: `Does ${name} support subagents?`, a: answer(caps.agents, "Yes.") },
    { cap: "format", q: `Can ${name} format files automatically after each edit?`, a: answer(caps.format, "Yes, the kit adds the hook:") },
    { cap: "secretGuard", q: `How do I stop ${name} reading .env files?`, a: answer(caps.secretGuard, "The kit sets this up for you:") },
  ];
}

const SETUP_PAGES = TOOL_PROFILES.map((tool) => ({
  path: `/setup/${tool.id}/`,
  file: `site/setup/${tool.id}/index.html`,
  og: `setup-${tool.id}`,
  parent: "/setup/",
  section: "/tools/",
  setup: tool.id,
  article: { published: "2026-10-11" },
  title: SETUP_KEYWORDS[tool.id].title,
  description: setupDescription(tool),
  ogTitle: `The ${tool.id === "generic" ? "AGENTS.md" : setupName(tool)} setup that ships clean code.`,
  llms: `What the kit sets up for ${tool.id === "generic" ? "any other coding agent" : setupName(tool)}: rules, skills, subagents, format on edit and secret guard, the files it writes, and how to install it.`,
  faq: () => setupFaq(tool),
}));

export const FAQ = CONTENT.homeFaq;

export const PAGES = CONTENT.pages.flatMap((entry) => {
  const page = entry.faq === "home" ? { ...entry, faq: FAQ } : entry;
  return entry.path === "/setup/" ? [page, ...SETUP_PAGES] : [page];
});

// ---------- markers and numbers ----------

const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function replaceBlock(html, name, content) {
  const start = `<!-- bake:${name} -->`;
  const end = `<!-- /bake:${name} -->`;
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from === -1 || to === -1) throw new Error(`missing <!-- bake:${name} --> block`);
  return html.slice(0, from + start.length) + content + html.slice(to);
}

/** Sets the text of every [data-bake=name] element; throws if one can't be filled (e.g. it wraps other markup). */
export function bakeValue(html, name, value) {
  const re = new RegExp(`(<([a-z]+)\\b[^>]*\\sdata-bake="${name}"[^>]*>)[^<]*(</\\2>)`, "g");
  let filled = 0;
  const out = html.replace(re, (_, open, _tag, close) => {
    filled++;
    return open + escapeHtml(value) + close;
  });
  const marked = html.split(`data-bake="${name}"`).length - 1;
  if (filled !== marked) throw new Error(`data-bake="${name}": filled ${filled} of ${marked} elements; each must hold plain text only`);
  return out;
}

function setCellVisible(html, name, visible) {
  const re = new RegExp(`<li data-bake-cell="${name}"( hidden)?>`, "g");
  return html.replace(re, visible ? `<li data-bake-cell="${name}">` : `<li data-bake-cell="${name}" hidden>`);
}

/** Bakes the live numbers. A null value (fetch failed, nothing stored) leaves the page as it is; a zero hides its cell. */
export function applyLive(html, live) {
  let out = html;
  for (const name of ["stars", "downloads"]) {
    const value = live[name];
    if (value === null || value === undefined) continue;
    if (value > 0) out = bakeValue(out, name, value.toLocaleString("en-US"));
    out = setCellVisible(out, name, value > 0);
  }
  if (live.version) out = bakeValue(out, "version", live.version);
  return out;
}

/** A warning line that GitHub Actions shows on the run summary, so a fallback in a green run is still seen. */
export function warningLine(message, env = process.env) {
  return env.GITHUB_ACTIONS ? `::warning title=build-site::${message}` : `warning: ${message}`;
}

const warn = (message) => console.warn(warningLine(message));

const newer = (a, b) => (a.split(".").map(Number).reduce((d, n, i) => d || n - Number(b.split(".")[i]), 0) > 0 ? a : b);

/**
 * The numbers to bake: fresh ones where fetched, else the last stored stars and downloads. The version is the newer of
 * npm's and package.json's, so a release commit (bumped here, not yet published) shows its own version.
 */
export function mergeLive(fetched, stored, packageVersion) {
  return {
    stars: fetched.stars ?? stored.stars ?? null,
    downloads: fetched.downloads ?? stored.downloads ?? null,
    version: fetched.version ? newer(fetched.version, packageVersion) : packageVersion,
  };
}

async function getJson(fetchImpl, url, headers = {}) {
  const res = await fetchImpl(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

/** Fetches each live number independently; a failure is a warning and a null, never a broken build. */
export async function fetchLive({ fetch: fetchImpl = fetch, token = process.env.GITHUB_TOKEN, warn: report = warn } = {}) {
  const sources = {
    stars: async () => {
      const auth = token ? { Authorization: `Bearer ${token}` } : {};
      const n = (await getJson(fetchImpl, `https://api.github.com/repos/${REPO}`, auth)).stargazers_count;
      if (!Number.isInteger(n)) throw new Error("GitHub: no stargazers_count");
      return n;
    },
    downloads: async () => {
      const n = (await getJson(fetchImpl, `https://api.npmjs.org/downloads/point/last-week/${PACKAGE}`)).downloads;
      if (!Number.isInteger(n)) throw new Error("npm downloads: no downloads field");
      return n;
    },
    version: async () => {
      const v = (await getJson(fetchImpl, `https://registry.npmjs.org/${PACKAGE}/latest`)).version;
      if (!/^\d+\.\d+\.\d+$/.test(v ?? "")) throw new Error("npm registry: no version");
      return v;
    },
  };
  const live = {};
  for (const [name, get] of Object.entries(sources)) {
    try {
      live[name] = await get();
    } catch (err) {
      report(`${name}: ${err.message}; keeping the last value`);
      live[name] = null;
    }
  }
  return live;
}

// ---------- Markdown (the subset CHANGELOG.md and the rules block use) ----------

function renderInline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${escapeHtml(resolveLink(href.replace(/&quot;/g, '"').replace(/&amp;/g, "&")))}">${label}</a>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
}

function resolveLink(href) {
  if (/^(https?:|mailto:|#|\/)/.test(href)) return href;
  return `${GITHUB}/blob/main/${href.replace(/^(\.\.\/)+/, "")}`;
}

export function renderMarkdown(md, { heading = (level, text) => `<h${level}>${renderInline(text)}</h${level}>` } = {}) {
  const out = [];
  let para = [];
  let list = null;
  const flushPara = () => {
    if (para.length) out.push(`<p>${renderInline(para.join(" "))}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>\n${list.items.map((i) => `<li>${renderInline(i.text)}${i.after}</li>`).join("\n")}\n</${list.tag}>`);
    list = null;
  };
  const lines = md.split("\n");
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n];
    // A fenced code block, on its own or indented inside a list item.
    const fence = line.match(/^(\s*)```/);
    if (fence) {
      const body = [];
      for (n++; n < lines.length && !lines[n].trim().startsWith("```"); n++) body.push(lines[n].slice(fence[1].length));
      const block = `<pre class="code-block"><code>${escapeHtml(body.join("\n"))}</code></pre>`;
      flushPara();
      if (fence[1] && list) {
        list.items.at(-1).after += `\n${block}\n`;
      } else {
        flushList();
        out.push(block);
      }
      continue;
    }
    if (line.startsWith("|")) {
      flushPara();
      flushList();
      const rows = [];
      for (; lines[n]?.startsWith("|"); n++) rows.push(lines[n].split("|").slice(1, -1).map((cell) => renderInline(cell.trim())));
      n--;
      const row = (cells, tag) => `<tr>${cells.map((cell) => `<${tag}>${cell}</${tag}>`).join("")}</tr>`;
      out.push(`<div class="table-wrap"><table><thead>${row(rows[0], "th")}</thead><tbody>${rows.slice(2).map((cells) => row(cells, "td")).join("")}</tbody></table></div>`);
      continue;
    }
    const h = line.match(/^(#{1,6}) (.*)$/);
    const ul = line.match(/^[-*] (.*)$/);
    const ol = line.match(/^\d+\. (.*)$/);
    if (h) {
      flushPara();
      flushList();
      out.push(heading(h[1].length, h[2]));
    } else if (ul || ol) {
      flushPara();
      const tag = ul ? "ul" : "ol";
      if (list?.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      list.items.push({ text: (ul ?? ol)[1], after: "" });
    } else if (/^\s+\S/.test(line) && list) {
      const item = list.items.at(-1);
      if (item.after) item.after += `<p>${renderInline(line.trim())}</p>`;
      else item.text += ` ${line.trim()}`;
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return out.join("\n");
}

export function renderChangelog(md) {
  return renderMarkdown(md, {
    heading: (level, text) => {
      if (level === 1) return "";
      const version = level === 2 && text.match(/^(\d+\.\d+\.\d+) — (.*)$/);
      if (level === 2 && !version && /^\d+\.\d+\.\d+/.test(text)) throw new Error(`CHANGELOG heading "${text}" should read "<version> — <date>"`);
      if (version) return `<h2 id="v${version[1].replace(/\./g, "-")}">${version[1]} <span class="date">${escapeHtml(version[2])}</span></h2>`;
      return `<h${level}>${renderInline(text)}</h${level}>`;
    },
  }).replace(/^\n+/, "");
}

// ---------- repo data ----------

function frontmatter(file) {
  const fm = readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  return Object.fromEntries(fm.split("\n").map((l) => l.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .trim();
}

export function siteData(live = {}) {
  const manifest = JSON.parse(readFileSync(path.join(ROOT, "installer/kit.manifest.json"), "utf8"));
  const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const tools = TOOL_PROFILES.map((tool) => ({ id: tool.id, name: tool.name, docs: tool.docs, checked: tool.checked, detect: tool.detect?.project ?? [], caps: capabilitiesOf(tool) }));
  const byCategory = (category) => manifest.components.filter((c) => c.category === category);
  const nameOf = (id) => manifest.components.find((c) => c.id === id)?.name ?? id;
  const component = (c) => ({ ...c, presets: presetNames(manifest, c.id), alsoInstalls: (c.dependsOn ?? []).map(nameOf) });
  const agents = byCategory("Agents").map((c) => {
    const access = frontmatter(path.join(ROOT, "kit/agents", `${c.id}.md`)).access;
    if (access !== "read-only" && access !== "edit") throw new Error(`kit/agents/${c.id}.md: access must be read-only or edit, not "${access}"`);
    return { ...component(c), access };
  });
  return {
    version: live.version ?? pkg.version,
    stars: live.stars ?? null,
    downloads: live.downloads ?? null,
    tools,
    toolCount: tools.filter((t) => t.id !== "generic").length,
    agents,
    skills: byCategory("Workflows/Skills").map(component),
    safety: byCategory("Hooks & Safety").map(component),
    rulesBlock: readFileSync(path.join(ROOT, "kit/instructions/agents-block.md"), "utf8"),
    rulebook: readFileSync(path.join(ROOT, "kit/rules/RULES.md"), "utf8"),
    changelog: readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8"),
    css: minifyCss(readFileSync(path.join(SITE, "style.css"), "utf8")),
  };
}

const faqAnswer = (item, data) => item.a.replace(/\{toolCount\}/g, String(data.toolCount));
const faqOf = (page) => (typeof page.faq === "function" ? page.faq() : page.faq) ?? [];
const headline = (page) => page.ogTitle.replace(/\.$/, "");
const crumbName = (page) => page.nav ?? headline(page);
const plain = (md) => md.replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1");

// ---------- head, header, footer ----------

function jsonLd(value) {
  return `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`;
}

function faqPage(page, data) {
  return {
    "@type": "FAQPage",
    mainEntity: faqOf(page).map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: plain(faqAnswer(item, data)) } })),
  };
}

function breadcrumbs(page) {
  const trail = [{ name: "Home", path: "/" }];
  if (page.parent) trail.push({ name: crumbName(PAGES.find((p) => p.path === page.parent)), path: page.parent });
  trail.push({ name: crumbName(page), path: page.path });
  return { "@type": "BreadcrumbList", itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: SITE_URL + t.path })) };
}

function structuredData(page, data) {
  if (page.path === "/") {
    return {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", name: "DayOneKit", url: `${SITE_URL}/`, inLanguage: "en", publisher: AUTHOR },
        {
          "@type": "SoftwareApplication",
          name: "DayOneKit",
          description: page.description,
          url: `${SITE_URL}/`,
          applicationCategory: "DeveloperApplication",
          operatingSystem: "macOS, Windows, Linux",
          softwareVersion: data.version,
          license: "https://opensource.org/licenses/MIT",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          downloadUrl: NPM,
          sameAs: [GITHUB, NPM],
          author: AUTHOR,
        },
        faqPage(page, data),
      ],
    };
  }
  const graph = [breadcrumbs(page)];
  const article = page.guide ?? page.article;
  if (article) {
    graph.push({
      "@type": "TechArticle",
      headline: headline(page),
      description: page.description,
      url: SITE_URL + page.path,
      image: `${SITE_URL}/og/${page.og}.png`,
      datePublished: article.published,
      dateModified: article.updated ?? article.published,
      author: AUTHOR,
      publisher: AUTHOR,
    });
  }
  if (faqOf(page).length) graph.push(faqPage(page, data));
  return graph.length === 1 ? { "@context": "https://schema.org", ...graph[0] } : { "@context": "https://schema.org", "@graph": graph };
}

export function renderHead(page, data) {
  const url = SITE_URL + page.path;
  const lines = [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}">`,
  ];
  if (page.og) {
    const image = `${SITE_URL}/og/${page.og}.png`;
    lines.push(
      `<link rel="canonical" href="${url}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="DayOneKit">`,
      `<meta property="og:url" content="${url}">`,
      `<meta property="og:title" content="${escapeHtml(page.title)}">`,
      `<meta property="og:description" content="${escapeHtml(page.description)}">`,
      `<meta property="og:image" content="${image}">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="${escapeHtml(page.ogTitle)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
      `<meta name="twitter:title" content="${escapeHtml(page.title)}">`,
      `<meta name="twitter:description" content="${escapeHtml(page.description)}">`,
      `<meta name="twitter:image" content="${image}">`,
    );
  }
  lines.push(
    `<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">`,
    `<meta name="theme-color" content="#0e100f" media="(prefers-color-scheme: dark)">`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`,
    `<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<link rel="manifest" href="/site.webmanifest">`,
    `<link rel="preload" href="/fonts/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>`,
    `<style>${data.css}</style>`,
    `<script>document.documentElement.classList.add("js")</script>`,
    `<script type="module" src="/app.js" onerror="document.documentElement.classList.remove('js')"></script>`,
  );
  if (page.path === "/") lines.push(`<link rel="modulepreload" href="/squares.js">`, `<script type="module" src="/home.js"></script>`);
  if (page.og) lines.push(jsonLd(structuredData(page, data)));
  return `\n  ${lines.join("\n  ")}\n  `;
}

// The docs' side list, in reading order. Tool setup pages belong to it too, under Tools.
const DOCS = ["/start/", "/install/", "/rules/", "/agents/", "/skills/", "/safety/", "/tools/", "/how-it-works/"].map((docPath) => PAGES.find((p) => p.path === docPath));
const inDocs = (page) => DOCS.includes(page) || page.section === "/tools/";

function navLink(href, label, { current = false, wide = false } = {}) {
  return `<a${wide ? ' class="wide"' : ""} href="${href}"${current ? ' aria-current="true"' : ""}>${label}</a>`;
}

function renderHeader(page) {
  return `
  <header class="top w">
    <a class="brand" href="/" aria-label="DayOneKit, home">${iconSvg("tick")}<span>DayOneKit</span></a>
    <nav aria-label="Main">
      ${navLink("/start/", "Docs", { current: inDocs(page) })}
      ${navLink("/guides/", "Guides", { current: page.path.startsWith("/guides/") })}
      ${navLink("/changelog/", "Changelog", { current: page.path === "/changelog/", wide: true })}
      ${navLink(GITHUB, "GitHub", { wide: true })}
      <a class="btn" href="${page.path === "/" ? "#install" : "/install/"}">Install</a>
    </nav>
  </header>
  `;
}

/** The docs' side list; on phones it folds into a dropdown. */
function renderSide(_, page) {
  const isCurrent = (p) => p === page || p.path === page.section;
  const links = DOCS.map((p) => `<li><a href="${p.path}"${isCurrent(p) ? ` aria-current="${p === page ? "page" : "true"}"` : ""}>${p.nav}</a></li>`).join("");
  return `
    <nav class="side" aria-label="Docs">
      <ul>${links}</ul>
      <details><summary>Docs: ${DOCS.find(isCurrent).nav}</summary><ul>${links}</ul></details>
    </nav>
    `;
}

function renderFooter(page) {
  const footer = `<footer class="foot w">
    <p>MIT, by <a href="https://vishalg.in">Vishal Gupta</a>. Version <span data-bake="version">0.0.0</span>, for <span data-bake="tool-count">0</span> tools.</p>
    <ul>
      <li data-bake-cell="stars" hidden><span data-bake="stars">0</span> GitHub stars</li>
      <li data-bake-cell="downloads" hidden><span data-bake="downloads">0</span> npm downloads last week</li>
      <li><a href="/setup/">Setup by tool</a></li>
      <li><a href="/guides/">Guides</a></li>
      <li><a href="/changelog/">Changelog</a></li>
      <li><a href="${NPM}">npm</a></li>
      <li><a href="${GITHUB}">GitHub</a></li>
      <li><a href="${GITHUB}#credits">Credits</a></li>
      <li><a href="/llms.txt">llms.txt</a></li>
    </ul>
  </footer>`;
  if (page.path !== "/") return `\n  ${footer}\n  `;
  return `
  <div class="close">${footer}
  <svg id="field" viewBox="0 0 ${FIELD.width} ${FIELD.height}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"></svg></div>
  `;
}

// ---------- generated page blocks ----------

const MARK = { yes: "set up", reference: "as reference", note: "needs a step from you", none: "not supported" };
const CAP_LABELS = { rules: "Rules", skills: "Skills", agents: "Agents", format: "Format on edit", secretGuard: "Secret guard" };
const SHORT_LABELS = { ...CAP_LABELS, format: "Format", secretGuard: "Secrets" };
const CAP_KINDS = Object.keys(CAP_LABELS);

const mark = (state) => `<span class="mark mark-${state}"></span>`;

/** A table with one row per tool, under a legend of the marks it uses for these kinds of support. */
function toolTable({ tools, kinds, caption, className = "", head, cells }) {
  const states = Object.keys(MARK).filter((state) => tools.some((t) => kinds.some((k) => t.caps[k].state === state)));
  const rows = tools.map((t) => `<tr><th scope="row"><a href="/setup/${t.id}/">${escapeHtml(t.name)}</a></th>${cells(t)}</tr>`).join("\n        ");
  return `
      <ul class="legend">${states.map((state) => `<li>${mark(state)}${MARK[state]}</li>`).join("")}</ul>
      <div class="table-wrap">
      <table${className && ` class="${className}"`}>
        <caption class="sr-only">${escapeHtml(caption)}</caption>
        <thead><tr><th scope="col">Tool</th>${head}</tr></thead>
        <tbody>
        ${rows}
        </tbody>
      </table>
      </div>
      `;
}

function capTable(tools, kinds, caption) {
  const head = kinds.map((k) => `<th scope="col">${SHORT_LABELS[k]}</th>`).join("");
  const cells = (t) => kinds.map((k) => `<td>${mark(t.caps[k].state)}<span class="sr-only">${MARK[t.caps[k].state]}</span></td>`).join("");
  return toolTable({ tools, kinds, caption, className: "caps", head, cells });
}

/** One row per tool with the installer's own explanation for one capability. */
function detailTable(tools, kind, caption) {
  const cells = (t) => `<td>${mark(t.caps[kind].state)}<span class="sr-only">${MARK[t.caps[kind].state]}: </span>${escapeHtml(t.caps[kind].detail)}</td>`;
  return toolTable({ tools, kinds: [kind], caption, head: '<th scope="col">How</th>', cells });
}

function toolList(data) {
  const items = data.tools.filter((t) => t.id !== "generic").map((t) => `<li><a href="/setup/${t.id}/">${escapeHtml(setupName(t))}</a></li>`);
  return `
      <ul class="tool-list">
        ${items.join("\n        ")}
      </ul>
      `;
}

// The manifest's one-line summaries for these two name Claude; the site covers every tool, and each
// component's own "what" text already says agents.
const SUMMARIES = {
  "format-hook": "Formats every file your agent edits, using your project’s own formatter.",
  "secret-guard": "Stops your agent from reading .env files and secrets/.",
};

/** A prompt to paste ("…") or a command (/feature, git …) is set as code; a description stays prose. */
function example(text) {
  return /^"[^"]*"$|^\/|^git /.test(text) ? `<code>${escapeHtml(text.replace(/^"(.*)"$/, "$1"))}</code>` : escapeHtml(text);
}

/** "recommended, full": the presets that install a component, as typed after --preset. */
export function presetNames(manifest, id) {
  return Object.keys(manifest.presets).filter((name) => manifest.presets[name].includes(id)).join(", ") || "none: choose it yourself";
}

function componentRow(c, extra = []) {
  const rows = [
    ["What it does", escapeHtml(c.explanation.what)],
    ["When it’s used", escapeHtml(c.explanation.when)],
    ["Example", example(c.explanation.example)],
    ...extra,
    ["Presets", c.presets],
  ];
  if (c.alsoInstalls.length) rows.push(["Also installs", escapeHtml(c.alsoInstalls.join(", "))]);
  if (c.external?.length) rows.push(["Needs", escapeHtml(c.external.join("; "))]);
  return `
        <article id="${c.id}">
          <h3><code>${escapeHtml(c.id)}</code></h3>
          <p>${escapeHtml(SUMMARIES[c.id] ?? c.summary)}</p>
          <dl>
            ${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("\n            ")}
          </dl>
        </article>`;
}

function componentRows(list, extra = () => []) {
  return `
      <div class="rows">${list.map((c) => componentRow(c, extra(c))).join("")}
      </div>
      `;
}

function toolsDetail(data) {
  return (
    data.tools
      .map(
        (t) => `
      <article id="${t.id}">
        <h3>${escapeHtml(t.name)} <code>${t.id}</code></h3>
        <dl>
          ${CAP_KINDS.map((k) => `<div><dt>${CAP_LABELS[k]}</dt><dd>${escapeHtml(t.caps[k].detail)}</dd></div>`).join("\n          ")}
          ${t.detect.length ? `<div><dt>Detected by</dt><dd>${t.detect.map((d) => `<code>${escapeHtml(d)}</code>`).join(", ")}</dd></div>` : ""}
        </dl>
        <p>Docs, checked ${t.checked}: ${t.docs.map((d) => `<a href="${escapeHtml(d)}">${escapeHtml(d.replace(/^https:\/\//, ""))}</a>`).join(" ")}</p>
      </article>`,
      )
      .join("") + "\n      "
  );
}

const installs = new Map();

/** What the installer writes for one tool in an empty project with the Recommended preset, from its own plan: [{ path, after }]. */
function installedFiles(toolId) {
  if (!installs.has(toolId)) {
    const empty = mkdtempSync(path.join(tmpdir(), "aek-plan-"));
    try {
      const manifest = loadManifest();
      const plan = planInstall({ manifest, target: projectTarget(empty), selected: presetSelection(manifest, "recommended"), tools: [toolId], homeDir: empty });
      if (plan.blockers.length) throw new Error(`${toolId}: ${plan.blockers.join("; ")}`);
      installs.set(toolId, plan.actions.map((action) => ({ path: action.path, after: action.after })).sort((a, b) => (a.path < b.path ? -1 : 1)));
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  }
  return installs.get(toolId);
}

/** The files of an install in one line per place, the way a person would describe them: [[place, what]]. */
function fileSummary(tool) {
  const paths = installedFiles(tool.id).map((f) => f.path);
  const has = (file) => paths.includes(file);
  const rows = [];
  const add = (file, what) => has(file) && rows.push([file, what]);
  add("AGENTS.md", "the rules, and a section about your project");
  add("CLAUDE.md", "one line that imports AGENTS.md");
  add("REVIEW.md", "what a code reviewer should look for");
  add(".cursor/BUGBOT.md", "the same review rules, for Bugbot");
  const skills = paths.filter((p) => p.endsWith("/SKILL.md"));
  if (skills.length) rows.push([`${path.posix.dirname(path.posix.dirname(skills[0]))}/`, `${skills.length} skills: ${skills.map((p) => path.posix.basename(path.posix.dirname(p))).join(", ")}`]);
  const agents = paths.filter((p) => /\/agents\/[\w.-]+\.(md|toml)$/.test(p));
  const native = agents.filter((p) => !p.startsWith(".agent-kit/"));
  if (native.length) rows.push([`${path.posix.dirname(native[0])}/`, `${native.length} sub-agents, in ${setupName(tool)}’s own format`]);
  for (const spec of [tool.formatHook, tool.secretGuard]) {
    if (!spec || spec.kind === "note") continue;
    const what = [tool.formatHook, tool.secretGuard].filter((s) => s?.file === spec.file).map((s) => (s === tool.formatHook ? "the format-on-edit hook" : "the .env and secrets/ guard")).join(" and ");
    if (!rows.some(([file]) => file === spec.file)) add(spec.file, what);
  }
  if (tool.instructions.kind === "gemini-context") add(".gemini/settings.json", "adds AGENTS.md to the files Gemini CLI reads, keeping GEMINI.md");
  const listed = (p) => rows.some(([place]) => (place.endsWith("/") ? p.startsWith(place) : p === place));
  const other = paths.filter((p) => !p.startsWith(".agent-kit/") && !listed(p));
  if (other.length) throw new Error(`${tool.id}: the setup page doesn't explain ${other.join(", ")}`);
  rows.push([".agent-kit/", `the rulebook, ${agents.length - native.length} reviewer and helper instructions, the plan template${has(".agent-kit/format.mjs") ? ", the format script" : ""}, the install record and backups`]);
  return rows;
}

const INSTALL_RECORD = ".agent-kit/install.json";

/** What the installer prints for a real install in an empty project, from its plan to "Done", with the middle of the file list left out. */
function installOutput(toolId) {
  const dir = mkdtempSync(path.join(tmpdir(), "aek-run-"));
  try {
    const run = spawnSync(process.execPath, [path.join(ROOT, "installer", "dist", "index.js"), "--target", dir, "--tools", toolId, "--yes"], { encoding: "utf8", env: { ...process.env, HOME: dir, USERPROFILE: dir } });
    if (run.status !== 0) throw new Error(`${toolId}: the installer failed: ${run.stderr}`);
    const lines = run.stdout.split(/\r?\n/);
    const [from, to] = [lines.indexOf("Plan:"), lines.findIndex((line) => line.startsWith("Done:"))];
    if (from < 0 || to < from) throw new Error(`${toolId}: no "Plan:" to "Done:" in the installer's output`);
    const plan = lines.slice(from, to + 1);
    const isFile = (line) => /^  [A-Z]+ /.test(line);
    const files = plan.filter(isFile);
    const shown = 6;
    return plan.filter((line) => !isFile(line) || files.indexOf(line) < shown).flatMap((line) => (line === files[shown - 1] ? [line, `  … ${files.length - shown} more`] : [line])).join("\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The start of an installed file, as the installer writes it. */
function excerpt(toolId, { file, lines, what }) {
  const text = installedFiles(toolId).find((f) => f.path === file)?.after;
  if (!text) throw new Error(`${toolId}: the installer doesn't write ${file}`);
  const all = text.trimEnd().split("\n");
  const shown = lines && lines < all.length ? [...all.slice(0, lines), "…"] : all;
  return `
      <p class="file-name">${escapeHtml(file)}</p>
      <div class="code-block"><pre data-file="${escapeHtml(file)}">${escapeHtml(shown.join("\n"))}</pre></div>
      <p>${escapeHtml(what)}</p>`;
}

/** The parts only the most-used tools' pages have: every file, the installer's output, and what's inside the files. */
function realInstall(id, excerpts) {
  const files = [...installedFiles(id).map((f) => f.path), INSTALL_RECORD].sort();
  return `
      <details>
        <summary>All ${files.length} files, with the install record</summary>
        <ul class="files">${files.map((file) => `<li><code>${escapeHtml(file)}</code></li>`).join("")}</ul>
      </details>
    </section>

    <section class="section">
      <h2 id="output">What the installer prints</h2>
      <p>From a real install in an empty project. Each file is listed before it’s written.</p>
      <div class="code-block"><pre data-output>${escapeHtml(installOutput(id))}</pre></div>
    </section>

    <section class="section">
      <h2 id="inside">What’s inside the files</h2>${excerpts.map((e) => excerpt(id, e)).join("")}`;
}

/** The paragraph under "Use it"; pages with numbered steps get the one that follows them. */
function usageNote(id, hasSteps) {
  if (id === "aider") return "Aider has no skills, so describe the task as usual. The rules tell it to plan, make small changes and show its checks.";
  if (!hasSteps) return `For anything beyond a small fix, ask for the <code>feature</code> skill: it plans, builds test-first, runs your checks and reviews. <a href="/skills/">All the skills.</a>`;
  const creator = id === "claude-code" ? ` Or see <a href="/guides/boris-cherny-claude-code-setup/">how Claude Code’s creator uses it</a>.` : "";
  return `The feature skill plans, builds test-first, runs your checks and reviews. <a href="/skills/">All the skills.</a> New to this? See <a href="/guides/how-to-use-ai-coding-agents/">how to work with an agent</a> and <a href="/guides/ai-coding-agent-workflow/">one change from plan to commit</a>.${creator}`;
}

function setupBody(id, data, page) {
  const tool = TOOL_PROFILES.find((t) => t.id === id);
  const caps = data.tools.find((t) => t.id === id).caps;
  const name = setupName(tool);
  const { lead, heading, excerpts, use } = SETUP_KEYWORDS[id];
  const notes = [...(tool.warnings ?? []).map((w) => `If your project has ${w.ifExists.join(" or ")}, the installer warns you: “${w.message}”`), ...(tool.nextSteps ?? [])];
  const command = id === "generic" ? "npx dayonekit" : `npx dayonekit --target . --tools ${id} --dry-run`;
  return `
    <div class="page-head">
      <p class="crumb"><a href="/setup/">Setup by tool</a></p>
      <h1>${escapeHtml(heading ?? `The best ${name} setup`)}</h1>
      <p class="lead">${escapeHtml(lead)}</p>
    </div>

    <section class="section">
      <h2 id="install">Install it</h2>
      <p>${id === "generic" ? "Run this in your project and pick “Any other agent (AGENTS.md)”." : "This shows what would change and writes nothing. Run it again without <code>--dry-run</code> to install."} Or <a href="/install/">let your agent do it</a>.</p>
      <div class="cmd"><code>${escapeHtml(command)}</code><button class="copy" type="button">Copy</button></div>
      ${notes.length ? `<ul class="points">${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>` : ""}
    </section>

    <section class="section">
      <h2 id="gets">What ${escapeHtml(name)} gets</h2>
      <div class="rows">${page.faq().map((item) => `
        <article><h3>${escapeHtml(item.q)}</h3><p>${mark(caps[item.cap].state)}${escapeHtml(item.a)}</p></article>`).join("")}
      </div>
    </section>

    <section class="section">
      <h2 id="files">The files it adds</h2>
      <p>This is what the Recommended preset writes in an empty project. Files you already have are backed up and merged, never overwritten.</p>
      <div class="rows compact">${fileSummary(tool).map(([file, what]) => `
        <div><code>${escapeHtml(file)}</code><p>${escapeHtml(what)}</p></div>`).join("")}
      </div>${excerpts ? realInstall(id, excerpts) : ""}
    </section>

    <section class="section">
      <h2 id="workflow">Use it</h2>${use ? `
      <ol class="steps-list">${use.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>` : ""}
      <p>${usageNote(id, Boolean(use))}</p>
      <p class="quiet-text">Checked against ${escapeHtml(name)}’s docs on ${escapeHtml(tool.checked)}: ${tool.docs.map((d) => `<a href="${escapeHtml(d)}">${escapeHtml(d.replace(/^https:\/\//, ""))}</a>`).join(", ")}</p>
    </section>
    `;
}

function linkList(items) {
  return `
      <ul class="links">
        ${items.map(([href, name, note]) => `<li><a href="${href}">${escapeHtml(name)}<span>${escapeHtml(note)}</span></a></li>`).join("\n        ")}
      </ul>
      `;
}

function setupList() {
  return linkList(PAGES.filter((p) => p.setup).map((p) => [p.path, p.setup === "generic" ? "Any other agent" : setupName(TOOL_PROFILES.find((t) => t.id === p.setup)), p.title.replace(/^Best .*? Setup: |^Best AGENTS\.md Setup for /, "")]));
}

function guideList() {
  const items = PAGES.filter((p) => p.guide).map((p) => `
        <article><h2><a href="${p.path}">${escapeHtml(headline(p))}</a></h2><p>${escapeHtml(p.description)}</p></article>`);
  return `
      <div class="rows">${items.join("")}
      </div>
      `;
}

function rulebook(md) {
  const sections = [...md.matchAll(/^## (\d+)\. (.+)$/gm)].map((m) => `<li>${escapeHtml(m[2])}</li>`);
  if (!sections.length) throw new Error('kit/rules/RULES.md: no "## N. Title" sections found');
  return `
      <ol class="steps-list">
        ${sections.join("\n        ")}
      </ol>
      `;
}

function faqBlock(data, page) {
  const items = faqOf(page).map((item, i) => `
        <details${i === 0 ? " open" : ""}><summary>${escapeHtml(item.q)}</summary>${renderMarkdown(faqAnswer(item, data))}</details>`);
  return `${items.join("")}\n      `;
}

/** The two ways to install, side by side in one panel. */
function installPanel() {
  return `
      <div class="get">
        <div class="pick" role="group" aria-label="How to install">
          <button type="button" data-way="ask" aria-pressed="true">Ask your agent (recommended)</button>
          <button type="button" data-way="run" aria-pressed="false">Run it yourself</button>
        </div>
        <div class="way" data-way="ask">
          <p>Paste this prompt into your coding agent.</p>
          <div class="prompt" id="prompt"><code>${escapeHtml(INSTALL_PROMPT)}</code></div>
          <div class="row"><button class="more" type="button" aria-expanded="false" aria-controls="prompt">Show full prompt</button><button class="copy" type="button">Copy prompt</button></div>
          <ul class="then">
            <li>It reads your project first, so the setup fits it</li>
            <li>It shows you every change it wants to make</li>
            <li>It installs only after you say yes</li>
          </ul>
        </div>
        <div class="way" data-way="run" hidden>
          <p>To update, uninstall, or install without an agent. On macOS, Linux or Git Bash:</p>
          <div class="row line"><code>curl -fsSL ${SITE_URL}/install.sh | bash</code><button class="copy" type="button">Copy command</button></div>
          <p>With Node.js 18 or newer:</p>
          <div class="row line"><code>npx dayonekit</code><button class="copy" type="button">Copy command</button></div>
          <pre class="term"><span><em>◇</em> Found in ~/code/my-app</span><span><i>  Tools   </i>Claude Code, Cursor</span><span><i>  Stack   </i>TypeScript (pnpm)</span><span><i>  Checks  </i>lint, typecheck, test</span><span></span><span><em>◆</em> What next?</span><span>  <em>●</em> Install</span><span><i>  ○ Customize…</i></span><span><i>  ○ Show the changes first</i></span><span><i>  ○ Cancel</i></span></pre>
        </div>
      </div>
      `;
}

const slugOf = (heading) => heading.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s/g, "-");

/** A page made from a file in docs/, so GitHub and the website always say the same. */
export function docBody(page, md = readFileSync(path.join(ROOT, page.doc), "utf8")) {
  const onSite = (href) => {
    const [file, anchor] = href.split("#");
    if (!file || /^https?:/.test(href)) return href;
    const source = path.posix.join(path.posix.dirname(page.doc), file);
    const target = PAGES.find((p) => p.doc === source);
    return target ? `${SITE_URL}${target.path}${anchor ? `#${anchor}` : ""}` : source;
  };
  const [, title, rest] = md.match(/^# (.+)\n([\s\S]*)$/);
  const text = rest.replace(/\]\(([^)\s]+)\)/g, (_, href) => `](${onSite(href)})`);
  const firstSection = text.indexOf("\n## ");
  const contents = [...text.matchAll(/^## (.+)$/gm)].map(([, heading]) => `<li><a href="#${slugOf(heading)}">${renderInline(heading)}</a></li>`);
  const heading = (level, name) => `<h${level} id="${slugOf(name)}">${renderInline(name)}</h${level}>`;
  return `
    <div class="page-head">
      ${page.parent ? `<p class="crumb"><a href="${page.parent}">Guides</a></p>\n      ` : ""}<h1>${renderInline(page.h1 ?? title)}</h1>
    </div>
    <div class="prose">
${renderMarkdown(text.slice(0, firstSection), { heading })}
<nav class="sheet" aria-label="On this page"><p>On this page</p><ol>${contents.join("")}</ol></nav>
${renderMarkdown(text.slice(firstSection), { heading })}
<p><a href="${GITHUB}/blob/main/${page.doc}">Read or edit this page on GitHub</a></p>
    </div>
  `;
}

/** The instructions behind the agent prompt, served at /install.md: the docs file with links that work from anywhere. */
export function agentInstructions(md) {
  return md.replace(/\]\(([^)\s]+)\)/g, (link, href) => (/^(https?:|#)/.test(href) ? link : `](https://raw.githubusercontent.com/${REPO}/main/${path.posix.join("docs", href)})`));
}

const BLOCKS = {
  doc: (_, page) => docBody(page),
  "tool-list": toolList,
  "install-panel": installPanel,
  side: renderSide,
  faq: faqBlock,
  "always-on": (d) => `\n${renderMarkdown(d.rulesBlock.replace(/^## .*\n/, ""))}\n      `,
  rulebook: (d) => rulebook(d.rulebook),
  agents: (d) => componentRows(d.agents, (c) => [["Access", c.access === "read-only" ? "Read-only: it reports, it doesn’t edit" : "Edits code"]]),
  skills: (d) => componentRows(d.skills),
  safety: (d) => componentRows(d.safety),
  "safety-table": (d) => capTable(d.tools, ["format", "secretGuard"], "Format on edit and secret guard by tool"),
  "tools-table": (d) => capTable(d.tools, CAP_KINDS, "What each tool gets"),
  "tools-detail": toolsDetail,
  "rules-by-tool": (d) => detailTable(d.tools, "rules", "How each tool reads the rules"),
  "secret-by-tool": (d) => detailTable(d.tools, "secretGuard", "How each tool keeps agents out of secrets"),
  "format-by-tool": (d) => detailTable(d.tools, "format", "Format on edit by tool"),
  "guide-list": guideList,
  "setup-list": setupList,
  setup: (d, page) => setupBody(page.setup, d, page),
  changelog: (d) => `\n${renderChangelog(d.changelog)}\n      `,
};

const LAYOUT_BLOCKS = ["head", "header", "footer"];

// Per-tool setup pages and pages from docs/ are generated whole: this shell, filled by one of the blocks above.
const pageShell = (page) => `<!doctype html>
<html lang="en">
<head><!-- bake:head --><!-- /bake:head --></head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <!-- bake:header --><!-- /bake:header -->

  <div class="w ${inDocs(page) ? "docs" : "read"}">${inDocs(page) ? "<!-- bake:side --><!-- /bake:side -->" : ""}
    <main id="main"><!-- bake:${page.doc ? "doc" : "setup"} --><!-- /bake:${page.doc ? "doc" : "setup"} --></main>
  </div>

  <!-- bake:footer --><!-- /bake:footer -->
</body>
</html>
`;

/** Tools the homepage's first screen names before "and N more". */
const HERO_TOOLS = 5;

const fillIcons = (html) => html.replace(/<svg data-icon="(\w+)"[^>]*>[\s\S]*?<\/svg>/g, (_, name) => iconSvg(name));

const BAKED_VALUES = ["version", "stars", "downloads", "tool-count", "more-tools", "agent-count", "skill-count"];

export function renderPage(html, page, data) {
  const unknown = [...html.matchAll(/<!-- bake:([\w-]+) -->/g)].map((m) => m[1]).filter((name) => !LAYOUT_BLOCKS.includes(name) && !(name in BLOCKS));
  if (unknown.length) throw new Error(`${page.file}: unknown bake block(s): ${unknown.join(", ")}`);
  const names = [...html.matchAll(/ data-bake="([^"]*)"/g)].map((m) => m[1]).filter((name) => !BAKED_VALUES.includes(name));
  if (names.length) throw new Error(`${page.file}: unknown data-bake name(s): ${names.join(", ")}`);
  let out = replaceBlock(html, "head", renderHead(page, data));
  out = replaceBlock(out, "header", renderHeader(page));
  out = replaceBlock(out, "footer", renderFooter(page));
  for (const [name, render] of Object.entries(BLOCKS)) {
    if (out.includes(`<!-- bake:${name} -->`)) out = replaceBlock(out, name, render(data, page));
  }
  out = bakeValue(out, "tool-count", String(data.toolCount));
  out = bakeValue(out, "more-tools", String(data.toolCount - HERO_TOOLS));
  out = bakeValue(out, "agent-count", String(data.agents.length));
  out = bakeValue(out, "skill-count", String(data.skills.length));
  return applyLive(fillIcons(out), data);
}

// ---------- crawl files ----------

/** Only guides have a real date to give; a build date on every page would tell search engines nothing. */
export function renderSitemap(pages) {
  const urls = pages
    .filter((p) => p.og)
    .map((p) => `  <url>\n    <loc>${SITE_URL}${p.path}</loc>${p.guide ? `\n    <lastmod>${p.guide.updated ?? p.guide.published}</lastmod>` : ""}\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobots() {
  const bots = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "*"];
  return [
    "# Everything here is public and may be cited. The wildcard already allows every crawler;",
    "# the named AI crawlers are listed to make that explicit.",
    "",
    ...bots.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", ""]),
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
  ].join("\n");
}

export function renderLlms(pages, data) {
  const lines = [
    "# DayOneKit",
    "",
    `> An open-source (MIT) kit of rules, sub-agents, skills and hooks that gives AI coding agents the workflow of a careful senior engineer: plan first, make small changes, verify with evidence, simplify and review. A safe installer (\`npx ${PACKAGE}\`) puts it into any project in the format of each of ${data.toolCount} AI coding tools (Claude Code, OpenAI Codex, Cursor, GitHub Copilot, Gemini CLI and more), or any agent that reads AGENTS.md.`,
    "",
    "The installer writes nothing until you confirm, can show every change first, merges AGENTS.md, CLAUDE.md and settings files instead of overwriting them, backs up files it changes, records what it did, and can update or uninstall cleanly. The always-on rules in AGENTS.md cost about 700 tokens per session; the full rulebook is reference that skills and agents open one section at a time.",
    "",
    "## Pages",
    "",
    ...pages.filter((p) => p.og).map((p) => `- [${p.path === "/" ? "Home" : crumbName(p)}](${SITE_URL}${p.path}): ${p.llms}`),
    "",
    "## Links",
    "",
    `- [GitHub repository](${GITHUB}): source, issues, docs (MIT)`,
    `- [npm package](${NPM}): \`npx ${PACKAGE}\``,
    `- [Install with your AI agent](${SITE_URL}/install.md): the instructions an agent follows to install the kit`,
    "",
  ];
  return lines.join("\n");
}

// ---------- images (headless Chrome; skipped without it) ----------

const runs = (bin) => spawnSync(bin, ["--version"], { stdio: "ignore", timeout: 10000 }).status === 0;

export function findChrome() {
  if (process.env.CHROME_PATH) {
    if (runs(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
    warn(`CHROME_PATH=${process.env.CHROME_PATH} doesn't run; looking for Chrome elsewhere`);
  }
  const windows = "C:/Program Files/Google/Chrome/Application/chrome.exe"; // it opens a window for --version, so only look for it
  if (existsSync(windows)) return windows;
  return ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].find(runs);
}

function screenshot(chrome, html, out, width, height) {
  const dir = mkdtempSync(path.join(tmpdir(), "aek-site-"));
  try {
    const file = path.join(dir, "page.html");
    writeFileSync(file, html);
    const shot = path.join(dir, "shot.png");
    const result = spawnSync(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--user-data-dir=${dir}`, `--window-size=${width},${height}`, "--virtual-time-budget=3000", `--screenshot=${shot}`, pathToFileURL(file).href], { stdio: "pipe", timeout: 60000 });
    if (result.status !== 0) throw new Error(`Chrome failed (status ${result.status}, signal ${result.signal}${result.error ? `, ${result.error.message}` : ""}): ${String(result.stderr).slice(0, 300)}`);
    if (!existsSync(shot) || statSync(shot).size === 0) throw new Error("Chrome exited without writing a screenshot");
    copyFileSync(shot, out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const fontFaces = () =>
  ["instrument-sans.woff2:Instrument Sans:400 600", "geist-mono.woff2:Geist Mono:400 500"]
    .map((spec) => {
      const [file, family, weight] = spec.split(":");
      if (!existsSync(path.join(SITE, "fonts", file))) throw new Error(`site/fonts/${file} is missing`);
      return `@font-face{font-family:"${family}";src:url("${pathToFileURL(path.join(SITE, "fonts", file)).href}");font-weight:${weight}}`;
    })
    .join("");

/** The site's look for a picture: its colors, type, the tick, and squares falling into order along the bottom. */
function pictureHtml({ width, height, css, body, fieldHeight, dark = false }) {
  const [paper, ink, green, glow] = dark ? ["#0d1110", "#eef2f0", "#34d58a", "52 213 138/.12"] : ["#fff", "#101312", "#00965a", "0 150 90/.13"];
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaces()}
*{box-sizing:border-box;margin:0}
body{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${paper};color:${ink};font-family:"Instrument Sans";-webkit-font-smoothing:antialiased}
svg{display:block;fill:${ink}}svg .a{fill:${green}}
h1{font-weight:600;letter-spacing:-.018em;line-height:1.08;text-wrap:balance}
.field{position:absolute;inset:auto 0 0;width:100%;height:${fieldHeight}px}
.glow{position:absolute;inset:0;background:linear-gradient(transparent 45%,rgb(${glow}))}
${css}</style></head><body><div class="glow"></div>
<svg class="field" viewBox="0 0 ${FIELD.width} ${FIELD.height}" preserveAspectRatio="xMidYMax slice">${fieldSvg()}</svg>
${body}</body></html>`;
}

function ogHtml(page) {
  return pictureHtml({
    width: 1200,
    height: 630,
    fieldHeight: 250,
    css: `.brand{position:absolute;left:72px;top:60px;display:flex;align-items:center;gap:16px;font-size:30px;font-weight:600}.brand svg{width:46px}
h1{position:absolute;left:72px;top:158px;max-width:940px;font-size:${page.ogTitle.length > 44 ? 72 : 84}px}`,
    body: `<div class="brand">${iconSvg("tick")}DayOneKit</div><h1>${escapeHtml(page.ogTitle)}</h1>`,
  });
}

/** The README's banner. It names no version, count or number, so it can't go out of date. */
function bannerHtml(dark) {
  return pictureHtml({
    width: 2560,
    height: 800,
    fieldHeight: 462,
    dark,
    css: `.field{left:auto;right:0;width:1980px;height:462px}
.brand{position:absolute;left:150px;top:112px;display:flex;align-items:center;gap:30px;font-size:58px;font-weight:600}.brand svg{width:92px}
h1{position:absolute;left:150px;top:240px;font-size:132px}`,
    body: `<div class="brand">${iconSvg("tick")}DayOneKit</div><h1>One shared setup<br>for every AI coding agent.</h1>`,
  });
}

/** Icons of 180px and up are home-screen icons, which platforms show on an opaque square. */
function iconHtml(size) {
  const svg = readFileSync(path.join(SITE, "favicon.svg"), "utf8");
  const square = size >= 180;
  const inner = square ? Math.round(size * 0.84) : size;
  return `<!doctype html><html><head><style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden;display:grid;place-items:center;background:${square ? "#ffffff" : "transparent"}}svg{display:block;width:${inner}px;height:${inner}px}</style></head><body>${svg}</body></html>`;
}

/** Renders every OG image and icon PNG into outDir. A failed job warns and leaves that file as it was. */
export function renderImages(chrome, { outDir = SITE, report = warn } = {}) {
  render(chrome, outDir, report, [
    ...PAGES.filter((p) => p.og).map((p) => [ogHtml(p), `og/${p.og}.png`, 1200, 630]),
    [iconHtml(32), "favicon-32.png", 32, 32],
    [iconHtml(180), "apple-touch-icon.png", 180, 180],
    [iconHtml(192), "icon-192.png", 192, 192],
    [iconHtml(512), "icon-512.png", 512, 512],
  ]);
}

function renderBanners(chrome) {
  const outDir = path.join(ROOT, ".github", "assets");
  mkdirSync(outDir, { recursive: true });
  render(chrome, outDir, warn, [
    [bannerHtml(false), "banner-light.png", 2560, 800],
    [bannerHtml(true), "banner-dark.png", 2560, 800],
  ]);
}

function render(chrome, outDir, report, jobs) {
  for (const [html, out, w, h] of jobs) {
    try {
      screenshot(chrome, html, path.join(outDir, out), w, h);
    } catch (err) {
      report(`${out}: ${err.message}; keeping the existing image`);
    }
  }
}

// ---------- main ----------

async function main() {
  const offline = process.argv.includes("--offline");
  const token = process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_TOKEN; // the installer and Chrome run below, and don't need it
  const stored = existsSync(LIVE_FILE) ? JSON.parse(readFileSync(LIVE_FILE, "utf8")) : {};
  const fetched = offline ? { stars: null, downloads: null, version: null } : await fetchLive({ token });
  const live = mergeLive(fetched, stored, JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")).version);
  if (fetched.stars !== null || fetched.downloads !== null) writeFileSync(LIVE_FILE, `${JSON.stringify({ stars: live.stars, downloads: live.downloads }, null, 2)}\n`);

  const data = siteData(live);
  for (const page of PAGES.filter((p) => p.setup || p.doc)) {
    const file = path.join(ROOT, page.file);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, pageShell(page));
  }
  for (const page of PAGES) {
    const file = path.join(ROOT, page.file);
    writeFileSync(file, renderPage(readFileSync(file, "utf8"), page, data));
  }
  writeFileSync(path.join(SITE, "sitemap.xml"), renderSitemap(PAGES));
  copyFileSync(path.join(ROOT, "install.sh"), path.join(SITE, "install.sh"));
  writeFileSync(path.join(SITE, "install.md"), agentInstructions(readFileSync(path.join(ROOT, "docs/install-with-an-agent.md"), "utf8")));
  writeFileSync(path.join(SITE, "robots.txt"), renderRobots());
  writeFileSync(path.join(SITE, "llms.txt"), renderLlms(PAGES, data));

  const chrome = offline ? null : findChrome();
  if (chrome) {
    renderImages(chrome);
    renderBanners(chrome);
  } else if (!offline) warn("Chrome not found (set CHROME_PATH); keeping the existing images");
  const missing = PAGES.filter((p) => p.og && !existsSync(path.join(SITE, "og", `${p.og}.png`)));
  if (missing.length) throw new Error(`no Open Graph image for ${missing.map((p) => p.path).join(", ")}; run the build where Chrome is available`);
  console.log(`built ${PAGES.length} pages: version ${data.version}, ${data.toolCount} tools, stars ${live.stars ?? "unknown"}, downloads ${live.downloads ?? "unknown"}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
