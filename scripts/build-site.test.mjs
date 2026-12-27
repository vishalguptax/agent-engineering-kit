import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkSite } from "./check-site.mjs";
import { diagramNames, diagramParts } from "./diagrams.mjs";
import { installCommands, installTabs } from "./install-commands.mjs";
import {
  PAGES,
  SITE_URL,
  agentInstructions,
  applyLive,
  bakeValue,
  docBody,
  fetchLive,
  mergeLive,
  presetNames,
  renderChangelog,
  renderHead,
  renderLlms,
  renderMarkdown,
  renderPage,
  renderRobots,
  renderSitemap,
  replaceBlock,
  siteData,
  warningLine,
} from "./build-site.mjs";
import { TOOL_PROFILES } from "../installer/dist/tools/profiles.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");

test("replaceBlock swaps only the content between a block's markers", () => {
  const html = "<p>a</p><!-- bake:x -->old<!-- /bake:x --><p>b</p>";
  assert.equal(replaceBlock(html, "x", "new"), "<p>a</p><!-- bake:x -->new<!-- /bake:x --><p>b</p>");
});

test("replaceBlock is idempotent and leaves other blocks alone", () => {
  const html = "<!-- bake:x -->1<!-- /bake:x --><!-- bake:y -->2<!-- /bake:y -->";
  const once = replaceBlock(html, "x", "9");
  assert.equal(replaceBlock(once, "x", "9"), once);
  assert.match(once, /<!-- bake:y -->2<!-- \/bake:y -->/);
});

test("replaceBlock throws when a page lacks the block, so a missing marker can't silently skip content", () => {
  assert.throws(() => replaceBlock("<p>no markers</p>", "x", "new"), /bake:x/);
});

test("replaceBlock inserts content literally, even with $ sequences", () => {
  assert.equal(replaceBlock("<!-- bake:x --><!-- /bake:x -->", "x", "$1 $& $$"), "<!-- bake:x -->$1 $& $$<!-- /bake:x -->");
});

test("bakeValue sets every element with that data-bake name", () => {
  const html = '<li>Edition <span data-bake="version">1.0.0</span></li><b data-bake="version">1.0.0</b><i data-bake="other">x</i>';
  assert.equal(bakeValue(html, "version", "1.2.3"), '<li>Edition <span data-bake="version">1.2.3</span></li><b data-bake="version">1.2.3</b><i data-bake="other">x</i>');
});

test("bakeValue throws when an element carries the name but can't be filled, instead of leaving a stale number", () => {
  assert.throws(() => bakeValue('<span data-bake="agent-count"><b>8</b></span>', "agent-count", "9"), /agent-count/);
});

test("bakeValue escapes HTML in the value", () => {
  assert.equal(bakeValue('<b data-bake="v">1</b>', "v", "<x>"), '<b data-bake="v">&lt;x&gt;</b>');
});

test("applyLive bakes fetched numbers and shows their cells", () => {
  const html = '<li data-bake-cell="stars" hidden><span data-bake="stars">0</span> stars</li><span data-bake="version">1.0.0</span>';
  const out = applyLive(html, { stars: 1234, downloads: null, version: "1.2.3" });
  assert.match(out, /<li data-bake-cell="stars"><span data-bake="stars">1,234<\/span>/);
  assert.match(out, /data-bake="version">1\.2\.3</);
});

test("applyLive keeps the last value when a fetch failed (null)", () => {
  const html = '<li data-bake-cell="stars"><span data-bake="stars">42</span></li><span data-bake="version">1.2.2</span>';
  assert.equal(applyLive(html, { stars: null, downloads: null, version: null }), html);
});

test("applyLive hides a count of zero instead of printing it", () => {
  const html = '<li data-bake-cell="downloads"><span data-bake="downloads">5</span></li>';
  assert.equal(applyLive(html, { stars: null, downloads: 0, version: null }), '<li data-bake-cell="downloads" hidden><span data-bake="downloads">5</span></li>');
});

test("mergeLive keeps the last stored stars and downloads, but falls back to package.json for the version", () => {
  assert.deepEqual(mergeLive({ stars: null, downloads: null, version: null }, { stars: 12, downloads: 30, version: "1.0.0" }, "1.2.3"), { stars: 12, downloads: 30, version: "1.2.3" });
  assert.deepEqual(mergeLive({ stars: 13, downloads: 0, version: "1.2.4" }, { stars: 12, downloads: 30 }, "1.2.3"), { stars: 13, downloads: 0, version: "1.2.4" });
  assert.deepEqual(mergeLive({ stars: null, downloads: null, version: null }, {}, "1.2.3"), { stars: null, downloads: null, version: "1.2.3" });
  assert.equal(mergeLive({ stars: 0, downloads: null, version: null }, { stars: 5 }, "1.2.3").stars, 0, "a fetched zero is a real value, not a failure");
  assert.equal(mergeLive({ stars: null, downloads: null, version: "1.2.3" }, {}, "1.10.0").version, "1.10.0", "a release commit shows its own, newer version");
  assert.equal(mergeLive({ stars: null, downloads: null, version: "1.10.0" }, {}, "1.9.9").version, "1.10.0");
});

test("fetchLive sends the GitHub token to the GitHub API only", async () => {
  const seen = {};
  const fakeFetch = async (url, init) => {
    seen[new URL(url).host] = init.headers.Authorization;
    return { ok: true, json: async () => ({ stargazers_count: 1, downloads: 1, version: "1.0.0" }) };
  };
  await fetchLive({ fetch: fakeFetch, token: "t", warn: () => {} });
  assert.deepEqual(seen, { "api.github.com": "Bearer t", "api.npmjs.org": undefined, "registry.npmjs.org": undefined });
});

test("warnings become GitHub Actions annotations in CI, so a fallback shows on the run summary", () => {
  assert.equal(warningLine("stars: offline", { GITHUB_ACTIONS: "true" }), "::warning title=build-site::stars: offline");
  assert.equal(warningLine("stars: offline", {}), "warning: stars: offline");
});

test("fetchLive returns null for each source that fails, and never throws", async () => {
  const warnings = [];
  const fakeFetch = async (url) => {
    if (url.includes("api.github.com")) return { ok: true, json: async () => ({ stargazers_count: 7 }) };
    if (url.includes("api.npmjs.org")) return { ok: false, status: 404, json: async () => ({}) };
    throw new Error("offline");
  };
  const live = await fetchLive({ fetch: fakeFetch, warn: (m) => warnings.push(m) });
  assert.deepEqual(live, { stars: 7, downloads: null, version: null });
  assert.equal(warnings.length, 2);
});

test("fetchLive rejects a response without the expected field", async () => {
  const fakeFetch = async () => ({ ok: true, json: async () => ({ error: "not found" }) });
  const live = await fetchLive({ fetch: fakeFetch, warn: () => {} });
  assert.deepEqual(live, { stars: null, downloads: null, version: null });
});

test("renderMarkdown renders the subset the changelog and rules use, escaping HTML", () => {
  const md = "Intro with `code`, **bold** and a [link](https://x.dev).\n\n- one <b>\n- two\n  continued\n\n1. first\n2. second";
  assert.equal(
    renderMarkdown(md),
    '<p>Intro with <code>code</code>, <strong>bold</strong> and a <a href="https://x.dev">link</a>.</p>\n' +
      "<ul>\n<li>one &lt;b&gt;</li>\n<li>two continued</li>\n</ul>\n" +
      "<ol>\n<li>first</li>\n<li>second</li>\n</ol>",
  );
});

test("renderMarkdown points repo-relative links at GitHub", () => {
  assert.match(renderMarkdown("See [docs](docs/working-habits.md)."), /href="https:\/\/github\.com\/vishalguptax\/dayonekit\/blob\/main\/docs\/working-habits\.md"/);
});

test("renderChangelog gives each version a heading with a stable anchor", () => {
  const html = renderChangelog("# Changelog\n\nIntro.\n\n## 1.2.3 — 2026-10-09\n\n### Fixes\n- A fix.\n");
  assert.match(html, /<h2 id="v1-2-3">1\.2\.3 <span class="date">2026-10-09<\/span><\/h2>/);
  assert.match(html, /<h3>Fixes<\/h3>/);
  assert.doesNotMatch(html, /Changelog/);
});

test("renderChangelog throws on a version heading it can't anchor, so #v links can't silently break", () => {
  assert.throws(() => renderChangelog("## 1.2.3 - 2026-10-09\n"), /1\.2\.3/);
});

test("renderChangelog renders every version in CHANGELOG.md", () => {
  const md = read("CHANGELOG.md");
  const versions = [...md.matchAll(/^## (\d+\.\d+\.\d+) /gm)].map((m) => m[1]);
  const html = renderChangelog(md);
  for (const v of versions) assert.match(html, new RegExp(`id="v${v.replace(/\./g, "-")}"`));
});

test("renderPage throws on a bake marker it doesn't know, so a misspelled block can't keep stale content", () => {
  const html = "<head><!-- bake:head --><!-- /bake:head --></head><!-- bake:header --><!-- /bake:header --><!-- bake:tool-table --><!-- /bake:tool-table --><!-- bake:footer --><!-- /bake:footer -->";
  assert.throws(() => renderPage(html, PAGES[5], siteData()), /tool-table/);
});

test("every page has a unique title of at most 60 characters and a unique description of at most 155", () => {
  const titles = PAGES.map((p) => p.title);
  const descriptions = PAGES.map((p) => p.description);
  for (const page of PAGES) {
    assert.ok(page.title.length <= 60, `${page.path} title is ${page.title.length} chars`);
    assert.ok(page.description.length <= 155, `${page.path} description is ${page.description.length} chars`);
  }
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(new Set(descriptions).size, descriptions.length);
});

test("renderHead has canonical, Open Graph, Twitter card and valid JSON-LD", () => {
  const data = siteData();
  for (const page of PAGES) {
    const head = renderHead(page, data);
    const url = SITE_URL + page.path;
    if (page.path === "/404.html") {
      // GitHub Pages serves it with HTTP 404, which keeps it out of search; it gets no canonical or share card.
      assert.doesNotMatch(head, /rel="canonical"|og:|twitter:|application\/ld\+json/);
      assert.match(head, /<title>Page not found/);
      continue;
    }
    assert.match(head, new RegExp(`<link rel="canonical" href="${url}">`));
    assert.match(head, new RegExp(`<meta property="og:url" content="${url}">`));
    assert.match(head, /<meta property="og:image" content="https:\/\/dayonekit\.vishalg\.in\/og\/[a-z-]+\.png">/);
    assert.match(head, /<meta name="twitter:card" content="summary_large_image">/);
    const blocks = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const types = blocks.flatMap((b) => (b["@graph"] ?? [b]).map((n) => n["@type"]));
    if (page.path === "/") {
      assert.ok(types.includes("SoftwareApplication") && types.includes("WebSite") && types.includes("FAQPage"));
    } else if (page.guide || page.article) {
      assert.deepEqual(types, ["BreadcrumbList", "TechArticle", ...(page.faq ? ["FAQPage"] : [])], page.path);
    } else {
      assert.deepEqual(types, ["BreadcrumbList", ...(page.faq ? ["FAQPage"] : [])], page.path);
    }
  }
});

test("the home page's SoftwareApplication carries the fields search engines need", () => {
  const head = renderHead(PAGES[0], siteData());
  const graph = JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
  const app = graph.find((n) => n["@type"] === "SoftwareApplication");
  assert.equal(app.applicationCategory, "DeveloperApplication");
  assert.equal(app.operatingSystem, "macOS, Windows, Linux");
  assert.equal(app.offers.price, "0");
  assert.equal(app.license, "https://opensource.org/licenses/MIT");
  assert.equal(app.author.name, "Vishal Gupta");
  assert.equal(app.author.url, "https://vishalg.in");
  assert.match(app.softwareVersion, /^\d+\.\d+\.\d+$/);
});

test("every FAQPage matches an FAQ visible on its page", () => {
  for (const page of PAGES.filter((p) => p.faq)) {
    const html = read(page.file);
    const graph = JSON.parse(renderHead(page, siteData()).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    assert.ok(faq.mainEntity.length > 0, page.path);
    for (const q of faq.mainEntity) assert.ok(html.includes(`>${q.name}</`), `${page.path} visible FAQ lacks: ${q.name}`);
  }
});

test("site-content.json placeholders are filled in, never shipped", () => {
  for (const page of PAGES) assert.doesNotMatch(read(page.file), /\{toolCount\}/, page.file);
});

test("a guide's breadcrumbs run Home > Guides > the guide", () => {
  const guide = PAGES.find((p) => p.guide);
  const ld = JSON.parse(renderHead(guide, siteData()).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const crumbs = ld["@graph"].find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.item);
  assert.deepEqual(crumbs, [`${SITE_URL}/`, `${SITE_URL}/guides/`, SITE_URL + guide.path]);
});

test("sitemap lists every indexable page, dates only the guides, and parses as a urlset", () => {
  const xml = renderSitemap(PAGES);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.doesNotMatch(xml, /404/);
  const urls = Object.fromEntries([...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?\s*<\/url>/g)].map((m) => [m[1], m[2]]));
  for (const page of PAGES.filter((p) => p.path !== "/404.html")) {
    assert.ok(SITE_URL + page.path in urls, page.path);
    assert.equal(urls[SITE_URL + page.path], page.guide ? (page.guide.updated ?? page.guide.published) : undefined, `${page.path}: a date only where a real one exists`);
  }
});

test("/install.md says exactly what docs/install-with-an-agent.md says, with links that work from anywhere", () => {
  const source = read("docs/install-with-an-agent.md");
  const served = read("site/install.md");
  assert.equal(served, agentInstructions(source));
  const withoutTargets = (md) => md.replace(/\]\([^)\s]+\)/g, "]()");
  assert.equal(withoutTargets(served), withoutTargets(source));
  const targets = [...served.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  assert.ok(targets.length > 0, "the source has links to check");
  for (const target of targets) assert.match(target, /^(https:\/\/|#)/);
  for (const target of targets.filter((t) => t.includes("/dayonekit/main/"))) assert.ok(existsSync(path.join(ROOT, target.split("/dayonekit/main/")[1])), target);
});

test("the agent prompt points at /install.md, and is the same on every page that has it", () => {
  const prompts = ["site/index.html", "site/install/index.html"].map((file) => read(file).match(/<code>(Install DayOneKit in this project\.[^<]*)<\/code>/)?.[1]);
  assert.match(prompts[0], /Read and follow https:\/\/dayonekit\.vishalg\.in\/install\.md\s/);
  assert.equal(prompts[0], prompts[1]);
});

test("setup pages name each tool properly and count the skills the Recommended preset installs", () => {
  const manifest = JSON.parse(read("installer/kit.manifest.json"));
  const skills = manifest.components.filter((c) => c.category === "Workflows/Skills" && manifest.presets.recommended.includes(c.id)).length;
  for (const page of PAGES.filter((p) => p.setup)) {
    const html = read(page.file);
    assert.doesNotMatch(html, /best your/i, page.path);
    const listed = html.match(/>(\d+) skills: /)?.[1];
    assert.equal(listed, page.setup === "aider" ? undefined : String(skills), page.path);
  }
});

for (const id of ["claude-code", "codex", "cursor"]) {
  test(`/setup/${id}/ lists the files, output and contents of a real install`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "dayonekit-setup-"));
    const target = path.join(dir, "project");
    const home = path.join(dir, "home");
    mkdirSync(target);
    mkdirSync(home);
    try {
      const run = spawnSync(process.execPath, [path.join(ROOT, "installer/dist/index.js"), "--target", target, "--tools", id, "--yes"], {
        encoding: "utf8",
        env: { ...process.env, HOME: home, USERPROFILE: home },
      });
      assert.equal(run.status, 0, run.stderr);
      const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      const html = read(`site/setup/${id}/index.html`);

      const written = readdirSync(target, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.relative(target, path.join(entry.parentPath ?? entry.path, entry.name)).replaceAll("\\", "/"));
      const listed = [...html.match(/<ul class="files">([\s\S]*?)<\/ul>/)[1].matchAll(/<code>(.*?)<\/code>/g)].map((m) => unescape(m[1]));
      assert.deepEqual(listed.sort(), written.sort());

      const output = unescape(html.match(/<pre data-output>([\s\S]*?)<\/pre>/)[1]).split("\n");
      const printed = run.stdout.split(/\r?\n/);
      const isMore = (line) => /^ *… \d+ more$/.test(line);
      const places = output.filter((line) => line && !isMore(line)).map((line) => printed.indexOf(line));
      assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), "every line is one the installer printed, in the same order");
      const fileLines = (lines) => lines.filter((line) => /^  [A-Z]+ /.test(line)).length;
      assert.equal(Number(output.find(isMore).match(/\d+/)[0]), fileLines(printed.slice(printed.indexOf("Plan:"))) - fileLines(output));
      assert.ok(output.some((l) => /^Done: \d+ file/.test(l)));

      const excerpts = [...html.matchAll(/<pre data-file="([^"]+)">([\s\S]*?)<\/pre>/g)];
      assert.ok(excerpts.length >= 3, "at least three file excerpts");
      for (const [, file, text] of excerpts) {
        const real = readFileSync(path.join(target, file), "utf8").replaceAll("\r\n", "\n");
        const shown = unescape(text);
        const start = shown.replace(/\n…$/, "");
        assert.ok(start.length > 20 && real.startsWith(start), `${file} differs from what the installer writes`);
        assert.equal(shown !== start, start !== real.trimEnd(), `${file}: a shortened excerpt ends in "…"`);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// People and search engines have these addresses. To retire one, add a redirect first.
const PUBLIC_PATHS = [
  "/",
  "/agents/",
  "/architecture/",
  "/changelog/",
  "/guides/",
  "/guides/agents-md-vs-claude-md/",
  "/guides/ai-code-review-agents/",
  "/guides/ai-coding-agent-workflow/",
  "/guides/ai-software-factory/",
  "/guides/boris-cherny-claude-code-setup/",
  "/guides/ci-gate/",
  "/guides/format-on-edit-hooks/",
  "/guides/how-to-use-ai-coding-agents/",
  "/guides/stop-ai-agents-reading-env/",
  "/guides/stop-ai-slop/",
  "/guides/stop-ai-weakening-tests/",
  "/guides/verify-ai-generated-code/",
  "/how-it-works/",
  "/install/",
  "/rules/",
  "/safety/",
  "/setup/",
  "/setup/aider/",
  "/setup/amp/",
  "/setup/antigravity/",
  "/setup/augment/",
  "/setup/claude-code/",
  "/setup/cline/",
  "/setup/codex/",
  "/setup/copilot/",
  "/setup/cursor/",
  "/setup/gemini/",
  "/setup/generic/",
  "/setup/grok/",
  "/setup/junie/",
  "/setup/kilo/",
  "/setup/kiro/",
  "/setup/opencode/",
  "/setup/warp/",
  "/setup/windsurf/",
  "/setup/zed/",
  "/skills/",
  "/start/",
  "/tools/",
];

test("every published address still exists", () => {
  assert.deepEqual(PUBLIC_PATHS.filter((address) => !PAGES.some((page) => page.path === address)), []);
});

test("the generic setup page reads as a sentence in its share title", () => {
  const page = PAGES.find((p) => p.path === "/setup/generic/");
  assert.doesNotMatch(page.ogTitle + page.llms, /The your/);
  assert.doesNotMatch(read("site/llms.txt"), /The your/);
});

test("the home page's description counts the same tools as the page", () => {
  const { description } = PAGES.find((p) => p.path === "/");
  const [, named, more] = description.match(/^Set up (.+?) and (\d+) more/);
  assert.equal(named.split(", ").length + Number(more), siteData().toolCount);
});

test("renderPage throws on a data-bake name it doesn't know, so a misspelled one can't keep an old number", () => {
  const page = PAGES.find((p) => p.path === "/404.html");
  const html = read(page.file).replace("</main>", '<b data-bake="skills-count">7</b></main>');
  assert.throws(() => renderPage(html, page, siteData()), /skills-count/);
});

test("without app.js, a page falls back to its no-script layout, so the install panel can't get stuck", () => {
  assert.match(read("site/install/index.html"), /<script type="module" src="\/app\.js" onerror="[^"]*classList\.remove\('js'\)">/);
  for (const script of ["app.js", "home.js", "squares.js"]) assert.equal(spawnSync(process.execPath, ["--check", path.join(ROOT, "site", script)]).status, 0, script);
});

test("the built site has no broken links, duplicate titles, missing entries or leftovers of the old design", () => {
  // website/scripts/pictures.mjs draws these for the published site; check-site.mjs looks for them there, before each deploy.
  const drawn = [...PAGES.filter((page) => page.og).map((page) => `/og/${page.og}.png`), "/favicon.svg", "/favicon-32.png", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png"];
  const problems = checkSite(path.join(ROOT, "site")).filter((problem) => !drawn.some((file) => problem.endsWith(`: ${file} doesn't exist`)));
  assert.deepEqual(problems, []);
});

test("checkSite reports each kind of problem", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "dayonekit-check-"));
  try {
    writeFileSync(path.join(dir, "index.html"), '<title>T</title><meta name="description" content="D"><h1>a</h1><h1>b</h1><a href="/gone/">x</a><a href="#nope">y</a><img src="/gone.png">');
    writeFileSync(path.join(dir, "two.html"), `<title>T</title><meta name="description" content="${"D".repeat(156)}"><meta property="og:image" content="https://dayonekit.vishalg.in/og/gone.png"><h1 id="a">a</h1><p id="a">Six skills</p><a href="/#elsewhere">z</a>`);
    writeFileSync(path.join(dir, "style.css"), "a{src:url(/fonts/gone.woff2)}");
    writeFileSync(path.join(dir, "site.webmanifest"), '{"icons":[{"src":"/icon-gone.png"}]}');
    mkdirSync(path.join(dir, "changelog"));
    writeFileSync(path.join(dir, "changelog", "index.html"), "six skills");
    writeFileSync(path.join(dir, "sitemap.xml"), "");
    writeFileSync(path.join(dir, "llms.txt"), "");
    const problems = checkSite(dir).join("\n");
    for (const expected of [/2 h1/, /\/gone\/ doesn't exist/, /#nope doesn't exist/, /\/gone\.png doesn't exist/, /sitemap\.xml/, /llms\.txt/, /same title/, /156 characters/, /"a" is used twice/, /\/#elsewhere doesn't exist/, /two\.html: still has .*six skills/, /og\/gone\.png doesn't exist/, /fonts\/gone\.woff2 doesn't exist/, /icon-gone\.png doesn't exist/]) assert.match(problems, expected);
    assert.doesNotMatch(problems, /changelog\/index\.html: still has/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("robots.txt allows every crawler, names the AI crawlers and points at the sitemap", () => {
  const robots = renderRobots();
  for (const bot of ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "*"]) {
    assert.match(robots, new RegExp(`User-agent: ${bot.replace("*", "\\*")}\\nAllow: /`));
  }
  assert.match(robots, /Sitemap: https:\/\/dayonekit\.vishalg\.in\/sitemap\.xml/);
  assert.doesNotMatch(robots, /Disallow/);
});

test("llms.txt has a summary and one line with a link per indexable page", () => {
  const llms = renderLlms(PAGES, siteData());
  assert.match(llms, /^# DayOneKit\n\n> /);
  for (const page of PAGES.filter((p) => p.path !== "/404.html")) assert.ok(llms.includes(`](${SITE_URL}${page.path})`), page.path);
});

test("the tool count comes from the installer's tool profiles, not a constant", () => {
  assert.equal(siteData().toolCount, TOOL_PROFILES.filter((t) => t.id !== "generic").length);
});

test("every committed page is exactly what the build produces (run `node scripts/build-site.mjs --offline` after changing a source)", () => {
  const stored = JSON.parse(read("scripts/live-numbers.json"));
  const data = siteData(mergeLive({ stars: null, downloads: null, version: null }, stored, JSON.parse(read("package.json")).version));
  for (const page of PAGES) {
    const html = read(page.file);
    assert.equal(renderPage(html, page, data), html, `${page.file} is stale`);
    assert.match(html, new RegExp(`data-bake="version">${data.version.replace(/\./g, "\\.")}<`), `${page.file} shows the version`);
    assert.match(html, new RegExp(`data-bake="tool-count">${data.toolCount}<`), `${page.file} shows the tool count`);
  }
});

test("every page file exists and carries the head, header and footer blocks", () => {
  for (const page of PAGES) {
    const html = read(page.file);
    for (const block of ["head", "header", "footer"]) assert.match(html, new RegExp(`<!-- bake:${block} -->[\\s\\S]*<!-- /bake:${block} -->`), `${page.file}: ${block}`);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${page.file} has one h1`);
  }
});

test("the README's banner has a light and a dark image that exist, at addresses npm can load too", () => {
  const picture = read("README.md").match(/<picture>[\s\S]*?<\/picture>/)?.[0] ?? "";
  const files = [...picture.matchAll(/(?:srcset|src)="https:\/\/raw\.githubusercontent\.com\/vishalguptax\/dayonekit\/main\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(files, [".github/assets/banner-dark.png", ".github/assets/banner-light.png"]);
  assert.match(picture, /<source media="\(prefers-color-scheme: dark\)" srcset="[^"]*banner-dark\.png">/);
  assert.match(picture, /alt="DayOneKit: one shared setup for every AI coding agent"/);
  for (const file of files) {
    const png = readFileSync(path.join(ROOT, file));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2560, 800], file);
    assert.ok(png.length < 300_000, `${file} is ${png.length} bytes`);
  }
});

test("the README's picture of the setup exists and is described", () => {
  const [, picture] = read("README.md").match(/\/dayonekit\/main\/(\.github\/assets\/setup\.png)" alt="[^"]{40,}"/) ?? [];
  assert.ok(picture && existsSync(path.join(ROOT, picture)));
});

test("the site serves the repository's own install scripts, and every page shows the same commands for them", () => {
  const commands = installCommands(SITE_URL).map(({ parts }) => parts.map(([, text]) => text).join(""));
  assert.deepEqual(commands, ["curl -fsSL https://dayonekit.vishalg.in/install.sh | bash", "irm https://dayonekit.vishalg.in/install.ps1 | iex", "npx dayonekit"]);
  const text = (file) => read(file).replace(/<[^>]+>/g, "");
  for (const file of ["README.md", "docs/start-here.md", "docs/manual-install.md", "site/index.html", "site/install/index.html"]) for (const command of commands) assert.ok(text(file).includes(command), `${file}: ${command}`);
  for (const [i, script] of ["install.sh", "install.ps1"].entries()) {
    assert.equal(read(`site/${script}`), read(script));
    assert.ok(read(script).includes(commands[i]), script);
  }
  assert.ok(read("website/src/pages/index.astro").includes("installTabs("), "the homepage shows the same tabs");
});

test("the install tabs work without scripts and with a screen reader: one open panel, each tied to its tab", () => {
  const html = installTabs(SITE_URL);
  const tabs = [...html.matchAll(/role="tab" id="([^"]+)"[^>]* aria-controls="([^"]+)" aria-selected="(true|false)"/g)];
  assert.equal(tabs.length, 3);
  for (const [i, [, id, panel, selected]] of tabs.entries()) {
    assert.match(html, new RegExp(`role="tabpanel" id="${panel}" aria-labelledby="${id}"${i === 0 ? ">" : " hidden>"}`));
    assert.equal(selected, String(i === 0));
  }
});

test("the npm package doesn't ship the site or the build script", () => {
  const pkg = JSON.parse(read("package.json"));
  for (const entry of pkg.files) assert.ok(!/^(site|website|scripts)\b/.test(entry), entry);
});

test("the Pages workflow builds, checks and deploys website/ on the right triggers with the right permissions", () => {
  const yml = read(".github/workflows/pages.yml").replace(/^\s*#.*$/gm, "");
  const inputs = ["docs/install-with-an-agent.md", "install.sh", "install.ps1", "website/**", "site/**", "scripts/build-site.mjs", "scripts/install-commands.mjs", "scripts/diagrams.mjs", ".github/workflows/pages.yml", "CHANGELOG.md", "kit/**", "installer/kit.manifest.json", "installer/dist/**", "package.json", "scripts/live-numbers.json", "scripts/site-content.json"];
  for (const p of inputs) assert.match(yml, new RegExp(`^\\s+- "${p.replace(/[.*/]/g, "\\$&")}"$`, "m"), p);
  assert.match(yml, /workflow_dispatch:/);
  assert.match(yml, /cron: "0 \*\/12 \* \* \*"/);
  assert.match(yml, /pages: write/);
  assert.match(yml, /id-token: write/);
  assert.match(yml, /group: pages/);
  assert.match(yml, /npm run build --prefix website/);
  assert.match(yml, /node scripts\/check-site\.mjs website\/dist/);
  assert.match(yml, /path: website\/dist/);
});

test("IndexNow: the deploy pings with the key that site/<key>.txt serves, only on pushes", () => {
  const yml = read(".github/workflows/pages.yml");
  const key = yml.match(/INDEXNOW_KEY: ([0-9a-f]{32})$/m)?.[1];
  assert.ok(key, "INDEXNOW_KEY is set in pages.yml");
  assert.equal(read(`site/${key}.txt`).trim(), key);
  assert.match(yml, /api\.indexnow\.org\/indexnow/);
  assert.match(yml, /if: github\.event_name == 'push'/);
});

test("site/CNAME names the custom domain", () => {
  assert.equal(read("site/CNAME").trim(), "dayonekit.vishalg.in");
  assert.ok(existsSync(path.join(ROOT, "site/.nojekyll")));
});

test("a component's card names the presets that really install it", () => {
  const manifest = { presets: { recommended: ["a"], full: ["a", "c"] } };
  assert.equal(presetNames(manifest, "a"), "recommended, full");
  assert.equal(presetNames(manifest, "c"), "full");
  assert.match(presetNames(manifest, "d"), /^none/);
});

test("renderMarkdown renders tables and code blocks, also inside a list item, escaping HTML", () => {
  assert.equal(
    renderMarkdown("| A | B |\n|---|---|\n| `x` | <b> |\n\n```sh\na < b\n\nc\n```"),
    '<div class="table-wrap"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td><code>x</code></td><td>&lt;b&gt;</td></tr></tbody></table></div>\n' +
      '<pre class="code-block"><code>a &lt; b\n\nc</code></pre>',
  );
  assert.equal(renderMarkdown("1. one:\n   ```text\n   # x\n     y\n   ```\n   Then this.\n2. two"), '<ol>\n<li>one:\n<pre class="code-block"><code># x\n  y</code></pre>\n<p>Then this.</p></li>\n<li>two</li>\n</ol>');
});

test("a page from docs/ links to other site pages where they exist, and to GitHub otherwise", () => {
  const page = { doc: "docs/start-here.md" };
  const html = docBody(page, "# T\n\nSee [gate](ci-gate.md), [habits](working-habits.md) and [part](#a-part).\n\n## A part\nText.\n");
  assert.match(html, /href="https:\/\/dayonekit\.vishalg\.in\/guides\/ci-gate\/"/);
  assert.match(html, /blob\/main\/docs\/working-habits\.md"/);
  assert.match(html, /href="#a-part"[\s\S]*<h2 id="a-part">/);
});

test("every link inside a docs page points to a heading on it", () => {
  for (const page of PAGES.filter((p) => p.doc)) {
    const html = docBody(page);
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `${page.doc}: #${id}`);
  }
});

test("the flowcharts: every arrow joins two boxes, every run is a path without gaps, and every source exists", () => {
  for (const name of diagramNames) {
    const { ends, runs, sources } = diagramParts(name);
    // CI's way back joins another arrow instead of a box.
    for (const [arrow, [from, to]] of Object.entries(ends)) assert.ok(from && (to || arrow === "ciFail"), `${name}: ${arrow}`);
    for (const [label, steps] of Object.entries(runs)) {
      for (const [i, [arrow]] of steps.entries()) {
        const [from] = ends[arrow];
        if (i > 0 && !["guide", "look", "send"].includes(arrow)) assert.equal(from, ends[steps[i - 1][0]][1], `${name}, ${label}: ${arrow}`);
      }
    }
    for (const source of sources) assert.ok(existsSync(path.join(ROOT, source)), source);
  }
});
