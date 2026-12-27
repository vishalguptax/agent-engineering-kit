// Compares the built site with the one it replaces: every address, title, description, heading, link target,
// anchor and piece of structured data must still be there. Usage: node scripts/compare.mjs <old dir> <new dir>
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const [oldDir, newDir] = process.argv.slice(2);
const htmlFiles = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? htmlFiles(path.join(dir, e.name), base) : e.name.endsWith(".html") ? [path.relative(base, path.join(dir, e.name))] : []));
const decode = (s) => s.replace(/<[^>]+>/g, " ").replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const one = (html, re) => decode(html.match(re)?.[1] ?? "");
const words = (html) => decode(html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, " ")).replace(/\s([.,:;)])/g, "$1");
const read = (dir, file) => readFileSync(path.join(dir, file), "utf8");
const main = (html) => html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";

const problems = [];
const files = htmlFiles(oldDir);
for (const file of files) {
  const say = (what) => problems.push(`${file}: ${what}`);
  if (!existsSync(path.join(newDir, file))) { say("missing"); continue; }
  let [before, after] = [read(oldDir, file), read(newDir, file)];
  const same = (name, re) => { if (one(before, re) !== one(after, re)) say(`${name} was "${one(before, re)}", now "${one(after, re)}"`); };
  same("title", /<title>([^<]*)<\/title>/);
  same("description", /<meta name="description" content="([^"]*)"/);
  for (const tag of ['href="/favicon.svg"', 'href="/favicon-32.png"', 'rel="apple-touch-icon"', 'rel="manifest"', 'name="theme-color"']) if (before.includes(tag) && !after.includes(tag)) say(`${tag} is gone from the head`);
  if (file === "404.html") continue; // not indexed
  same("og:title", /<meta property="og:title" content="([^"]*)"/);
  same("og:image", /<meta property="og:image" content="([^"]*)"/);
  same("canonical", /<link rel="canonical" href="([^"]*)"/);
  same("h1", /<h1[^>]*>([\s\S]*?)<\/h1>/);
  const ld = (html) => html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "";
  if (ld(before) !== ld(after)) say("structured data differs");
  if (file === "index.html") continue; // the homepage is rewritten on purpose
  for (const [, id] of main(before).matchAll(/<h[23][^>]* id="([^"]+)"/g)) if (!after.includes(` id="${id}"`)) say(`anchor #${id} is gone`);
  for (const [, href] of main(before).matchAll(/<a [^>]*href="([^"]+)"/g)) if (!after.includes(`href="${href}"`)) say(`link to ${href} is gone`);
  const now = words(after);
  before = before.replace(/<nav class="sheet" aria-label="On this page">[\s\S]*?<\/nav>/, ""); // Starlight has its own
  for (const [, block] of main(before).matchAll(/<(?:p|li|td|h[1-4]|summary)\b[^>]*>([\s\S]*?)<\/(?:p|li|td|h[1-4]|summary)>/g)) if (!now.includes(words(block))) say(`text is gone: "${words(block).slice(0, 80)}"`);
}
console.log(problems.length ? problems.join("\n") : `all ${files.length} pages kept their address, title, description, headings, links, text and structured data`);
process.exitCode = problems.length ? 1 : 0;
