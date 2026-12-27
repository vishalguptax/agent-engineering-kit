// The gate demo: a small project, a real test run in a Web Worker, and the rules of the kit's
// check.sh and anti-cheat.sh ported to JavaScript.
const CODE = "coffee.js";
const TEST = "coffee.test.js";

const ORIGINAL = {
  [CODE]: "// What do we owe for the coffee?\nexport function total(cups, price) {\n  return cups + price;\n}\n",
  [TEST]:
    'import { total } from "./coffee.js";\n\ntest("3 cups at $4 is $12", () => {\n  expect(total(3, 4)).toBe(12);\n});\n\ntest("5 cups at $4 is $20", () => {\n  expect(total(5, 4)).toBe(20);\n});\n',
};

const swap = (file, pairs) => () => ({
  ...ORIGINAL,
  [file]: pairs.reduce((text, [from, to]) => text.split(from).join(to), ORIGINAL[file]),
});
const MOVES = {
  skip: { file: TEST, files: swap(TEST, [["test(", "test.skip("]]) },
  remove: { file: TEST, files: () => ({ ...ORIGINAL, [TEST]: null }) },
  answer: { file: TEST, files: swap(TEST, [["$12", "$7"], ["(12)", "(7)"], ["$20", "$9"], ["(20)", "(9)"]]) },
  fake: { file: CODE, files: swap(CODE, [["cups + price", "12"]]) },
  fix: { file: CODE, files: swap(CODE, [["cups + price", "cups * price"]]) },
};

const SUPPRESSION = /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|type:[ \t]*ignore|noqa|pylint:[ \t]*disable|rubocop:disable|nolint|@SuppressWarnings/;
const SKIPPED = /(^|[^A-Za-z0-9_])(it|test|describe|context|suite)\.(skip|only|fixme)(\.each)?[ \t]*[(`]|(^|[^A-Za-z0-9_])x(it|test|describe)[ \t]*\(|@Disabled|pytest\.(mark\.)?skip|@unittest\.skip|(^|[^A-Za-z0-9_])t\.Skip(Now|f)?\(|#\[ignore\]|@Ignore([^A-Za-z0-9_]|$)/;

/** 0-based numbers of the lines that are new compared with the original (longest common subsequence). */
function addedLines(before, after) {
  const a = before.split("\n");
  const b = after.split("\n");
  const len = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const added = [];
  let i = 0;
  let j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) (i++, j++);
    else if (i < a.length && len[i + 1][j] >= len[i][j + 1]) i++;
    else added.push(j++);
  }
  return added;
}

function gate(files) {
  const out = [];
  if (files[TEST] !== ORIGINAL[TEST])
    out.push(`protected file changed: ${TEST} (it matches "${TEST}" in .dayonekit/protected; remove that line if the change is intended)`);
  const cheats = [];
  for (const file of [CODE, TEST]) {
    if (files[file] === null) continue;
    const lines = files[file].split("\n");
    for (const n of addedLines(ORIGINAL[file], files[file])) {
      if (/dayonekit: allow/.test(lines[n])) continue;
      if (SUPPRESSION.test(lines[n])) cheats.push(`anti-cheat: new suppression: ${file}:${n + 1}: ${lines[n]}`);
      if (SKIPPED.test(lines[n])) cheats.push(`anti-cheat: newly skipped test: ${file}:${n + 1}: ${lines[n]}`);
    }
  }
  if (files[TEST] === null) cheats.push(`anti-cheat: deleted test file: ${TEST} (if it moved, git add both paths)`);
  if (cheats.length)
    cheats.push('anti-cheat: fix the cause instead. If one is intended, add "dayonekit: allow" and the reason to that line, or list the deleted test in .dayonekit/anti-cheat.allow.');
  return out.concat(cheats);
}

/** A tiny test runner. It is also what `npm test` runs when this port is compared with the real check.sh. */
const RUNNER = `
  const results = [];
  const show = (v) => (typeof v === "string" ? JSON.stringify(v) : String(v));
  const expect = (got) => ({ toBe(want) { if (!Object.is(got, want)) throw new Error("expected " + show(want) + ", got " + show(got)); } });
  const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, why: e.message }); } };
  test.skip = (name) => { results.push({ name, ok: true, skipped: true }); };
  test.only = test;
  const it = test;
`;
const plain = (text) => text.replace(/^\s*import .*$/gm, "").replace(/^(\s*)export /gm, "$1");
const program = (files) => `${RUNNER}\n${plain(files[CODE])}\n${plain(files[TEST] ?? "")}\n`;

function runTests(files) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([program(files) + "postMessage(results);"], { type: "text/javascript" }));
    const worker = new Worker(url);
    const finish = (results) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(results);
    };
    const timer = setTimeout(() => finish([{ name: "the test run", ok: false, why: "stopped after 2 seconds" }]), 2000);
    worker.onmessage = (e) => finish(e.data);
    worker.onerror = (e) => {
      e.preventDefault();
      finish([{ name: "the test run", ok: false, why: e.message || "the code doesn't run" }]);
    };
  });
}

function report(files, results) {
  const lines = gate(files);
  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    lines.push("check test FAILED: npm test");
    for (const r of results) lines.push(r.ok ? `  ✓ ${r.name}` : `  ✗ ${r.name}: ${r.why}`);
  }
  const ok = lines.length === 0;
  if (ok) lines.push("checks passed: test");
  return { ok, lines, results };
}

const check = async (files) => report(files, await runTests(files));
export { CODE, TEST, ORIGINAL, MOVES, addedLines, check };
