import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyPlan } from "../src/core/apply.js";
import { suggestChecks } from "../src/core/suggest-checks.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { planInstall } from "../src/core/plan.js";
import { projectTarget } from "../src/core/target.js";
import { makeFixture, read, tempDir } from "./fixtures.js";

const manifest = loadManifest();
const skip = process.platform === "win32";
const kitFile = (rel: string) => path.join(KIT_ROOT, rel);

function git(dir: string, ...args: string[]) {
  return spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=Test", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
}

function write(dir: string, file: string, content: string) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), content);
}

/** A repo on branch main with the kit's gate installed in `folder` and committed, plus `files`. */
function repo(files: Record<string, string>, folder = "."): string {
  const dir = makeFixture("empty");
  git(dir, "init", "-q", "-b", "main");
  mkdirSync(path.join(dir, folder, ".agent-kit"), { recursive: true });
  for (const name of ["check.sh", "anti-cheat.sh"]) copyFileSync(kitFile(`checks/${name}`), path.join(dir, folder, ".agent-kit", name));
  copyFileSync(kitFile("hooks/stop-gate.mjs"), path.join(dir, folder, ".agent-kit/stop-gate.mjs"));
  for (const [file, content] of Object.entries(files)) write(dir, file, content);
  commit(dir, "init");
  return dir;
}

function commit(dir: string, message: string) {
  git(dir, "add", "-A");
  assert.equal(git(dir, "commit", "-q", "--no-verify", "-m", message).status, 0);
}

function check(dir: string, ...args: string[]) {
  return spawnSync("sh", [".agent-kit/check.sh", ...args], { cwd: dir, encoding: "utf8" });
}

function stop(dir: string) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: dir, CURSOR_VERSION: "", DEVIN_PROJECT_DIR: "" };
  const result = spawnSync(process.execPath, [path.join(dir, ".agent-kit/stop-gate.mjs"), "--from", "claude"], { cwd: dir, input: JSON.stringify({ cwd: dir }), env, encoding: "utf8" });
  return result.stdout.trim() ? JSON.parse(result.stdout) : null;
}

// --- nothing configured ---

test("check.sh says nothing was checked when no commands are configured, and doesn't block", { skip }, () => {
  const dir = repo({ ".agent-kit/checks.conf": "# only comments\n", "a.py": "1\n" });
  write(dir, "a.py", "def f(: broken\n");
  const result = check(dir);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^nothing was checked: /);
  assert.doesNotMatch(result.stdout, /passed/);
  assert.equal(check(dir, "--fast").stdout, "", "the after-edit run stays quiet");
});

test("stop-gate tells the user once that nothing was checked, and never records a pass", { skip }, () => {
  const dir = repo({ ".agent-kit/checks.conf": "", "a.py": "1\n" });
  write(dir, "a.py", "2\n");
  const first = stop(dir);
  assert.equal(first.decision, undefined, "the stop is allowed");
  assert.match(first.systemMessage, /nothing was checked/);
  assert.equal(JSON.parse(read(dir, ".agent-kit/state/stop-gate.json")).result, "unchecked");
  write(dir, "a.py", "3\n");
  assert.equal(stop(dir), null, "said once, not on every turn");
});

test("npm's placeholder test script is never suggested as a check", () => {
  const dir = makeFixture("empty");
  write(dir, "package.json", JSON.stringify({ scripts: { test: 'echo "Error: no test specified" && exit 1', lint: "eslint ." } }));
  assert.equal(suggestChecks(projectTarget(dir)), "[fast]\nlint: npm run lint\n");
});

// --- installed in a subfolder of the repository ---

test("in a subfolder install, check.sh finds its own checks, protected files and suppressions", { skip }, () => {
  const dir = repo({ "apps/web/.agent-kit/checks.conf": "test: exit 1\n", "apps/web/.agent-kit/protected": "spec/*\n", "apps/web/spec/a.ts": "1\n" }, "apps/web");
  const web = path.join(dir, "apps/web");
  write(web, "spec/a.ts", "2\n");
  write(web, "b.ts", "// @ts-ignore\n");
  write(dir, "other/c.ts", "// @ts-ignore\n");
  const { status, stdout } = check(web);
  assert.equal(status, 1);
  assert.match(stdout, /check test FAILED/);
  assert.match(stdout, /protected file changed: spec\/a\.ts/);
  assert.match(stdout, /new suppression: b\.ts:1:/);
  assert.doesNotMatch(stdout, /other\/c\.ts/, "another package's files aren't this install's");
});

test("in a subfolder install, stop-gate blocks on that folder's failing checks only", { skip }, () => {
  const dir = repo({ "apps/web/.agent-kit/checks.conf": "test: exit 1\n" }, "apps/web");
  const web = path.join(dir, "apps/web");
  write(dir, "other.ts", "1\n");
  assert.equal(stop(web), null, "nothing changed here");
  write(web, "a.ts", "1\n");
  assert.equal(stop(web).decision, "block");
});

test("the hook line shown for a subfolder install works in a real commit", { skip }, () => {
  const dir = makeFixture("empty");
  git(dir, "init", "-q");
  mkdirSync(path.join(dir, "apps/my web"), { recursive: true });
  const web = path.join(dir, "apps/my web");
  const plan = planInstall({ manifest, target: projectTarget(web), selected: ["checks", "anti-cheat"], tools: ["generic"], checks: "test: true\n", homeDir: tempDir("kit-home-") });
  applyPlan({ manifest, plan });
  const line = plan.notes.map((n) => /pre-commit hook: (sh .*)$/.exec(n)?.[1]).find(Boolean);
  assert.ok(line, plan.notes.join("\n"));
  writeFileSync(path.join(dir, ".git/hooks/pre-commit"), `#!/bin/sh\n${line}\n`, { mode: 0o755 });
  write(web, "a.ts", "ok\n");
  git(dir, "add", "-A");
  const good = git(dir, "commit", "-m", "good");
  assert.equal(good.status, 0, good.stdout + good.stderr);
  write(web, "a.ts", "ok\n// @ts-ignore\n");
  git(dir, "add", "-A");
  const bad = git(dir, "commit", "-m", "bad");
  assert.notEqual(bad.status, 0);
  assert.match(bad.stdout + bad.stderr, /new suppression: a\.ts:2/);
});

// --- the agent commits its work ---

test("stop-gate checks work the agent committed since its last stop", { skip }, () => {
  const dir = repo({ ".agent-kit/checks.conf": "test: ! grep -q broken a.ts\n", "a.ts": "ok\n" });
  assert.equal(stop(dir), null);
  write(dir, "a.ts", "broken\n");
  commit(dir, "broken");
  assert.equal(stop(dir).decision, "block", "a clean tree with a new commit is still checked");
  write(dir, "a.ts", "ok\n");
  commit(dir, "fixed");
  assert.equal(stop(dir), null);
});

test("stop-gate doesn't check commits that arrived by switching branches", { skip }, () => {
  const dir = repo({ ".agent-kit/checks.conf": "test: ! grep -q broken a.ts\n", "a.ts": "ok\n" });
  git(dir, "checkout", "-q", "-b", "theirs");
  write(dir, "a.ts", "broken\n");
  commit(dir, "theirs");
  git(dir, "checkout", "-q", "main");
  assert.equal(stop(dir), null);
  git(dir, "checkout", "-q", "theirs");
  assert.equal(stop(dir), null);
});

// --- --base: the gate a branch can't edit ---

const GATE = { ".agent-kit/checks.conf": "test: ! grep -q broken a.ts\n", ".agent-kit/protected": "spec/*\n", "a.ts": "ok\n", "spec/a.test.ts": "it('a')\n" };

function branch(files: Record<string, string>, base: Record<string, string> = GATE): string {
  const dir = repo(base);
  git(dir, "checkout", "-q", "-b", "work");
  for (const [file, content] of Object.entries(files)) write(dir, file, content);
  if (Object.keys(files).length > 0) commit(dir, "work");
  return dir;
}

test("--base passes a clean branch and fails committed suppressions, protected files and broken code", { skip }, () => {
  const fine = check(branch({ "b.ts": "fine\n" }), "--base", "main");
  assert.equal(fine.status, 0, fine.stdout);
  for (const [files, expected] of [
    [{ "b.ts": "// @ts-ignore\n" }, /new suppression: b\.ts:1/],
    [{ "spec/a.test.ts": "weaker\n" }, /protected file changed: spec\/a\.test\.ts/],
    [{ "a.ts": "broken\n" }, /check test FAILED/],
  ] as const) {
    const dir = branch(files);
    assert.doesNotMatch(check(dir).stdout, /suppression|protected/, "the default run can't see committed work");
    const result = check(dir, "--base", "main");
    assert.equal(result.status, 1);
    assert.match(result.stdout, expected);
  }
});

test("security: --base uses the base branch's checks and lists, and reports edits to them", { skip }, () => {
  const dir = branch({ ".agent-kit/checks.conf": "test: true\n", ".agent-kit/protected": "", ".agent-kit/anti-cheat.sh": "exit 0\n", "a.ts": "broken\n// @ts-ignore\n", "spec/a.test.ts": "weaker\n" });
  assert.equal(check(dir).status, 0, "the branch's own config passes everything");
  const { status, stdout } = check(dir, "--base", "main");
  assert.equal(status, 1);
  for (const expected of [/check test FAILED/, /new suppression: a\.ts:2/, /protected file changed: spec\/a\.test\.ts/, /gate file changed: \.agent-kit\/checks\.conf/, /gate file changed: \.agent-kit\/anti-cheat\.sh/, /gate file changed: \.agent-kit\/protected/]) assert.match(stdout, expected);
});

test("--base: a gate change alone fails until a person allows it; adding protected lines is fine", { skip }, () => {
  const changed = branch({ ".agent-kit/checks.conf": "test: true\nlint: true\n" });
  assert.equal(check(changed, "--base", "main").status, 1);
  assert.equal(check(changed, "--base", "main", "--allow-gate-changes").status, 0);
  const stricter = check(branch({ ".agent-kit/protected": "spec/*\nmore/*\n" }), "--base", "main");
  assert.equal(stricter.status, 0, stricter.stdout);
});

test("security: --base counts a new anti-cheat.allow as a gate change and doesn't use it", { skip }, () => {
  const dir = branch({ ".agent-kit/anti-cheat.allow": "*\n" }, { ...GATE, "x.test.ts": "it('x')\n" });
  rmSync(path.join(dir, "x.test.ts"));
  commit(dir, "drop test");
  const { stdout } = check(dir, "--base", "main");
  assert.match(stdout, /deleted test file: x\.test\.ts/);
  assert.match(stdout, /gate file changed: \.agent-kit\/anti-cheat\.allow/);
});

test("--base fails when nothing is configured to check, and explains a missing or unsafe ref", { skip }, () => {
  const empty = branch({ "b.ts": "1\n" }, { ".agent-kit/checks.conf": "# none\n" });
  const unchecked = check(empty, "--base", "main");
  assert.equal(unchecked.status, 1);
  assert.match(unchecked.stdout, /nothing was checked/);
  const dir = branch({});
  const missing = check(dir, "--base", "nope");
  assert.equal(missing.status, 2);
  assert.match(missing.stdout, /can't find nope/);
  assert.equal(check(dir, "--base", "--output=pwned").status, 2);
  assert.ok(!existsSync(path.join(dir, "pwned")));
  assert.equal(check(dir, "--base", "main", "--staged").status, 2);
});

test("security: --base never falls back to the branch's own settings, whichever folder it runs in", { skip }, () => {
  const none = branch({ ".agent-kit/checks.conf": "test: true\n" }, { "a.ts": "1\n" });
  const result = check(none, "--base", "main");
  assert.equal(result.status, 2);
  assert.match(result.stdout, /main has no \.agent-kit\/checks\.conf in this folder/);

  // A package's gate can't be swapped for the root's looser one by deleting it, or for another folder's by a link.
  const base = { ".agent-kit/checks.conf": "test: true\n", "web/.agent-kit/checks.conf": "test: false\n", "web/a.ts": "1\n" };
  const deleted = branch({}, base);
  rmSync(path.join(deleted, "web/.agent-kit"), { recursive: true });
  commit(deleted, "drop gate");
  const inWeb = (dir: string) => spawnSync("sh", [kitFile("checks/check.sh"), "--base", "main"], { cwd: path.join(dir, "web"), encoding: "utf8" });
  assert.match(inWeb(deleted).stdout, /check test FAILED/);
  const linked = branch({}, base);
  git(linked, "mv", "web", "web2");
  write(linked, "web2/.agent-kit/checks.conf", "test: true\n");
  symlinkSync("web2", path.join(linked, "web"));
  commit(linked, "link");
  assert.equal(inWeb(linked).status, 2);
});

test("security: --base --files-only compares files without running any command", { skip }, () => {
  const conf = { ...GATE, ".agent-kit/checks.conf": "test: touch ran\n" };
  const fine = branch({ "b.ts": "1\n" }, conf);
  assert.equal(check(fine, "--base", "main", "--files-only").status, 0);
  assert.ok(!existsSync(path.join(fine, "ran")));
  assert.equal(check(branch({ "b.ts": "// @ts-ignore\n" }, conf), "--base", "main", "--files-only").status, 1);
  assert.equal(check(fine, "--files-only").status, 2);
});

test("security: moving, linking or oddly naming a protected file still counts as changing it", { skip }, () => {
  const moved = branch({});
  git(moved, "mv", "spec/a.test.ts", "old.txt");
  assert.match(check(moved, "--staged").stdout, /protected file changed: spec\/a\.test\.ts/);
  commit(moved, "move");
  assert.match(check(moved, "--base", "main").stdout, /protected file changed: spec\/a\.test\.ts/);
  const linked = branch({});
  rmSync(path.join(linked, "spec/a.test.ts"));
  symlinkSync("/dev/null", path.join(linked, "spec/a.test.ts"));
  git(linked, "add", "-A");
  assert.match(check(linked, "--staged").stdout, /protected file changed/);
  assert.match(check(branch({ 'spec/q"b.ts': "1\n" }), "--base", "main").stdout, /protected file changed: spec\/q"b\.ts/);
  assert.match(check(branch({ "spec/b.ts": "1\n" }, { ...GATE, ".agent-kit/protected": "spec/*\r\n" }), "--base", "main").stdout, /protected file changed/);
});

test("security: anti-cheat can't be blinded by attributes, fake diff headers, renames, links or odd names", { skip }, () => {
  const antiCheat = (dir: string, ...args: string[]) => spawnSync("sh", [kitFile("checks/anti-cheat.sh"), ...args], { cwd: dir, encoding: "utf8" }).stdout;
  const dir = repo({ "u.test.ts": "it('a', () => { expect(1).toBe(1) })\n", "v.test.ts": "it('b', () => { expect(2).toBe(2) })\n", "w.test.ts": "it('c', () => { expect(3).toBe(3) })\n" });
  write(dir, ".gitattributes", "*.ts -diff\n");
  write(dir, "a.ts", "/*\n++ b/x.md\n*/\n// @ts-ignore\n");
  git(dir, "mv", "u.test.ts", "u.txt");
  git(dir, "mv", "w.test.ts", "moved.test.ts");
  rmSync(path.join(dir, "v.test.ts"));
  symlinkSync("/dev/null", path.join(dir, "v.test.ts"));
  git(dir, "add", "-A");
  const staged = antiCheat(dir, "--staged");
  assert.match(staged, /new suppression: a\.ts:4/);
  assert.match(staged, /deleted test file: u\.test\.ts/);
  assert.match(staged, /deleted test file: v\.test\.ts/);
  assert.doesNotMatch(staged, /w\.test\.ts/, "a test that moved is still a test");
  write(dir, "a=b.ts", "1\n");
  write(dir, "z.ts", "it.skip.each([1])('x')\nit.only('y')\n");
  assert.match(antiCheat(dir), /skipped test: z\.ts:1[\s\S]*skipped test: z\.ts:2/);
});

test("an empty command isn't a pass, and a file named like an option isn't one", { skip }, () => {
  assert.match(check(repo({ ".agent-kit/checks.conf": "test:\n" })).stdout, /line 1 has no command/);
  const dir = repo({ ".agent-kit/checks.conf": "[fast web]\nlint: printf '<%s>' {files}; exit 1\n", "web/a.ts": "1\n" });
  assert.match(check(dir, "--fast", "web/--config=evil.js").stdout, /<\.\/--config=evil\.js>/);
});

test("--base works from the base branch's copy of the script, as the CI recipe runs it", { skip }, () => {
  const dir = branch({ ".agent-kit/check.sh": "exit 0\n", "a.ts": "broken\n" });
  const copy = path.join(tempDir("kit-ci-"), "check.sh");
  writeFileSync(copy, git(dir, "show", "main:.agent-kit/check.sh").stdout);
  const result = spawnSync("sh", [copy, "--base", "main"], { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /gate file changed: \.agent-kit\/check\.sh/);
});

test("the stop-gate checks a commit even when an untracked file stays, or a branch was created after it", { skip }, () => {
  for (const after of [[], ["checkout", "-q", "-b", "next"]]) {
    const dir = repo({ ".agent-kit/check.sh": readFileSync(kitFile("checks/check.sh"), "utf8"), ".agent-kit/checks.conf": "test: ! grep -q broken a.ts\n", ".gitignore": ".agent-kit/state/\n", "a.ts": "ok\n" });
    if (after.length === 0) write(dir, "notes.txt", "1\n");
    assert.equal(stop(dir), null);
    write(dir, "a.ts", "broken\n");
    git(dir, "add", "a.ts");
    git(dir, "commit", "-q", "-m", "break");
    if (after.length > 0) git(dir, ...after);
    assert.equal(stop(dir)?.decision, "block");
  }
});

test("security: a test renamed to a dead extension counts as deleted; a real move or JS to TS doesn't", { skip }, () => {
  const body = "it('a', () => { expect(1).toBe(1) })\n";
  for (const [to, isDeleted] of [["a.test.js.bak", true], ["a.test.md", true], ["t/a.test.js", false], ["a.test.ts", false], ["t/t\u00e9st.test.js", false]] as const) {
    const dir = branch({}, { ...GATE, "a.test.js": body });
    mkdirSync(path.join(dir, "t"));
    git(dir, "mv", "a.test.js", to);
    commit(dir, "move");
    assert.equal(/deleted test file: a\.test\.js/.test(check(dir, "--base", "main").stdout), isDeleted, to);
  }
});

test("security: with --base an agent can't allow its own suppression; a person can", { skip }, () => {
  const dir = branch({ "b.ts": "// @ts-ignore agent-kit: allow (types are wrong)\n" });
  const alone = check(dir, "--base", "main");
  assert.equal(alone.status, 1);
  assert.match(alone.stdout, /a person must also allow it/);
  assert.equal(check(dir, "--base", "main", "--allow-gate-changes").status, 0);
});

test("security: a tab in a file name or a NUL byte can't hide a suppression", { skip }, () => {
  const dir = branch({ "n.md\tx.ts": "// @ts-ignore\n", "nul.ts": "/*\0*/ // @ts-ignore\n" });
  assert.equal((check(dir, "--base", "main").stdout.match(/new suppression/g) ?? []).length, 2);
});

test("--base lets a change outside every section through, and says it wasn't checked", { skip }, () => {
  const result = check(branch({ "README.md": "1\n" }, { ".agent-kit/checks.conf": "[gate web]\ntest: false\n", "web/a.ts": "1\n" }), "--base", "main");
  assert.equal(result.status, 0);
  assert.match(result.stdout, /nothing was checked: no section/);
});

test("a changed submodule runs its folder's checks", { skip }, () => {
  const sub = repo({ "a.ts": "1\n" });
  const dir = repo({ ".agent-kit/checks.conf": "[gate libs/s]\nsub: exit 1\n", "a.ts": "1\n" });
  git(dir, "-c", "protocol.file.allow=always", "submodule", "add", "-q", sub, "libs/s");
  git(dir, "commit", "-q", "--no-verify", "-m", "add");
  write(path.join(dir, "libs/s"), "a.ts", "2\n");
  git(path.join(dir, "libs/s"), "commit", "-qam", "bump");
  assert.match(check(dir).stdout, /check sub FAILED/);
});

test("security: --base reports edits to the hook scripts that run the gate; adding run.sh is fine", { skip }, () => {
  const dir = repo({ ".agent-kit/checks.conf": "test: true\n", "a.txt": "1\n" });
  git(dir, "switch", "-qc", "change");
  copyFileSync(kitFile("hooks/run.sh"), path.join(dir, ".agent-kit/run.sh"));
  commit(dir, "add run.sh");
  assert.equal(check(dir, "--base", "main").status, 0, check(dir, "--base", "main").stdout);
  git(dir, "switch", "-qc", "next");
  for (const file of ["run.sh", "stop-gate.mjs"]) {
    write(dir, `.agent-kit/${file}`, file === "run.sh" ? "exit 0\n" : "process.exit(0);\n");
    commit(dir, `switch off ${file}`);
    const result = check(dir, "--base", "change");
    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes(`gate file changed: .agent-kit/${file} `), result.stdout);
  }
});
