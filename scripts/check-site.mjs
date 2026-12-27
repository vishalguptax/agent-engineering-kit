#!/usr/bin/env node
// Checks the built website as a visitor or a search engine would see it, and lists every problem it finds.
//
// node scripts/check-site.mjs [folder]    website/dist when no folder is given

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE_URL = "https://dayonekit.vishalg.in";

// Wording and styling of the old design, and mistakes that were on the old site.
const LEFTOVERS = [/newsreader/i, /jetbrains-mono/i, /#d1401f|#b5341a|#f2a33a/i, /§0\d/, /class="label"/, /six skills/i, /the best your/i];

const filesIn = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesIn(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** The problems found in the site at `dir`, one line each. */
export function checkSite(dir) {
  const problems = [];
  const files = filesIn(dir);
  const pages = new Map(
    files.filter((file) => file.endsWith(".html")).map((file) => {
      const url = `/${path.relative(dir, file).split(path.sep).join("/")}`.replace(/index\.html$/, "");
      return [url, readFileSync(file, "utf8").replace(/<!--[\s\S]*?-->/g, "")];
    }),
  );
  const isServed = (url) => pages.has(url) || (existsSync(path.join(dir, url)) && statSync(path.join(dir, url)).isFile());
  const hasId = (url, id) => pages.get(url)?.includes(` id="${id}"`);
  const sitemap = readFileSync(path.join(dir, "sitemap.xml"), "utf8");
  const llms = readFileSync(path.join(dir, "llms.txt"), "utf8");

  const seen = { title: new Map(), description: new Map() };
  const unique = (kind, value, url, max) => {
    if (!value) return problems.push(`${url}: no ${kind}`);
    if (value.length > max) problems.push(`${url}: the ${kind} is ${value.length} characters, over ${max}`);
    if (seen[kind].has(value)) problems.push(`${url}: same ${kind} as ${seen[kind].get(value)}`);
    seen[kind].set(value, url);
  };

  for (const [url, html] of pages) {
    unique("title", decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ""), url, 60);
    unique("description", decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ""), url, 155);
    const h1s = html.match(/<h1[\s>]/g)?.length ?? 0;
    if (h1s !== 1) problems.push(`${url}: ${h1s} h1 headings`);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    for (const id of new Set(ids.filter((value, i) => ids.indexOf(value) !== i))) problems.push(`${url}: id "${id}" is used twice`);

    for (const [, attribute, image] of html.matchAll(/ (?:href|src)="([^"]*)"|<meta property="og:image" content="([^"]*)"/g)) {
      const link = decode(attribute ?? image).replace(SITE_URL, "") || "/";
      if (/^(https?:|mailto:|data:)/.test(link)) continue;
      const [target, id] = link.split("#");
      const page = target || url;
      if (!isServed(page)) problems.push(`${url}: ${page} doesn't exist`);
      else if (id && !hasId(page, id)) problems.push(`${url}: ${target}#${id} doesn't exist`);
    }

    if (url !== "/404.html") {
      if (!sitemap.includes(`<loc>${SITE_URL}${url}</loc>`)) problems.push(`${url}: not in sitemap.xml`);
      if (!llms.includes(`](${SITE_URL}${url})`)) problems.push(`${url}: not in llms.txt`);
    }
  }

  const manifest = path.join(dir, "site.webmanifest");
  const loaded = [
    ...files.filter((f) => f.endsWith(".css")).flatMap((f) => [...readFileSync(f, "utf8").matchAll(/url\(["']?(\/[^"')]+)/g)].map((m) => [path.basename(f), m[1]])),
    ...(existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")).icons.map((icon) => ["site.webmanifest", icon.src]) : []),
  ];
  for (const [from, url] of loaded) if (!isServed(url)) problems.push(`${from}: ${url} doesn't exist`);

  for (const file of files.filter((f) => /\.(html|css|js|svg|md|txt|webmanifest)$/.test(f))) {
    const name = path.relative(dir, file).split(path.sep).join("/");
    if (name === "changelog/index.html") continue; // its history may mention anything
    const text = readFileSync(file, "utf8");
    for (const leftover of LEFTOVERS) if (leftover.test(text)) problems.push(`${name}: still has ${leftover}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "website", "dist");
  const problems = checkSite(dir);
  for (const problem of problems) console.error(problem);
  console.log(problems.length ? `${problems.length} problem(s)` : `${dir}: no problems found`);
  process.exit(problems.length ? 1 : 0);
}
