// Turns the repo's own files into what Astro renders: src/generated/pages.json (every page's text, headings and
// structured data) and the crawl files in public/. The text and its rules live in scripts/build-site.mjs.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { agentInstructions, FAQ, fetchLive, mergeLive, PAGES, renderLlms, renderMarkdown, renderPage, renderRobots, renderSitemap, siteData } from "../../scripts/build-site.mjs";

const WEBSITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.join(WEBSITE, "..");
const PUBLIC = path.join(WEBSITE, "public");
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");

const offline = process.argv.includes("--offline");
const stored = JSON.parse(read("scripts/live-numbers.json"));
const fetched = offline ? { stars: null, downloads: null, version: null } : await fetchLive({ token: process.env.GITHUB_TOKEN });
const data = siteData(mergeLive(fetched, stored, JSON.parse(read("package.json")).version));

const text = (html) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const setupNames = new Map(data.tools.map((tool) => [tool.id, tool.name]));

/** The parts of a finished page that Starlight lays out itself, and the rest as HTML. */
function split(page) {
  const html = renderPage(read(page.file), page, data);
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1];
  const head = main?.match(/<div class="page-head">([\s\S]*?)<\/div>/);
  const h1 = main?.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  if (!main || !h1) throw new Error(`${page.file}: no <main> or no <h1>`);
  const headings = [...main.matchAll(/<h([23])[^>]*? id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map(([, depth, slug, title]) => ({ depth: Number(depth), slug, text: text(title) }));
  const intro = head ? head[1].match(/<p class="lead">([\s\S]*?)<\/p>/)?.[1] : undefined;
  const crumb = head ? head[1].match(/<p class="crumb">([\s\S]*?)<\/p>/)?.[1] : undefined;
  return {
    path: page.path,
    title: page.title,
    description: page.description,
    heading: text(h1),
    intro,
    crumb,
    image: page.og && `/og/${page.og}.png`,
    imageAlt: page.ogTitle,
    tool: page.setup && setupNames.get(page.setup),
    nav: page.nav ?? page.ogTitle?.replace(/\.$/, "") ?? text(h1),
    headings,
    // Starlight lists the page's headings itself.
    body: (head ? main.replace(head[0], "") : main.replace(/<h1[\s\S]*?<\/h1>/, "")).replace(/<nav class="sheet" aria-label="On this page">[\s\S]*?<\/nav>/, ""),
    jsonLd: html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1],
  };
}

const pages = PAGES.map((page) => (page.path === "/" ? { ...split(page), body: "" } : split(page))); // src/pages/index.astro is the homepage
mkdirSync(path.join(WEBSITE, "src/generated"), { recursive: true });
writeFileSync(
  path.join(WEBSITE, "src/generated/pages.json"),
  JSON.stringify({ version: data.version, stars: data.stars, downloads: data.downloads, toolCount: data.toolCount, pages, faq: FAQ.map((item) => ({ q: item.q, html: renderMarkdown(item.a.replaceAll("{toolCount}", String(data.toolCount))) })) }),
);

writeFileSync(path.join(PUBLIC, "sitemap.xml"), renderSitemap(PAGES));
writeFileSync(path.join(PUBLIC, "robots.txt"), renderRobots());
writeFileSync(path.join(PUBLIC, "llms.txt"), renderLlms(PAGES, data));
writeFileSync(path.join(PUBLIC, "install.md"), agentInstructions(read("docs/install-with-an-agent.md")));
for (const script of ["install.sh", "install.ps1"]) cpSync(path.join(ROOT, script), path.join(PUBLIC, script));
for (const file of ["CNAME", ".nojekyll", "site.webmanifest", "79c2001290f5ea7fb79977088a7dfa3a.txt"]) cpSync(path.join(ROOT, "site", file), path.join(PUBLIC, file));
console.log(`prepared ${pages.length} pages, version ${data.version}`);
