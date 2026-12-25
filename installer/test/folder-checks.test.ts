import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_ROOT } from "../src/core/manifest.js";
import { makeFixture } from "./fixtures.js";

const skip = process.platform === "win32";
const dash = spawnSync("sh", ["-c", "command -v dash"], { encoding: "utf8" }).stdout.trim();

function git(dir: string, ...args: string[]) {
  return spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=Test", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
}

function write(dir: string, file: string, content: string) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), content);
}

/** A committed monorepo with these checks and apps/web, services/api and packages/ui. */
function monorepo(conf: string): string {
  const dir = makeFixture("empty");
  git(dir, "init", "-q");
  for (const file of ["apps/web/a.ts", "services/api/a.go", "packages/ui/a.ts", "README.md"]) write(dir, file, "1\n");
  write(dir, ".agent-kit/checks.conf", conf);
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "init");
  return dir;
}

function check(dir: string, args: string[] = [], shell = "sh") {
  return spawnSync(shell, [path.join(KIT_ROOT, "checks/check.sh"), ...args], { cwd: dir, encoding: "utf8" });
}

const CONF = "[fast]\nroot: true\n[fast apps/web]\nlint: pwd; printf '<%s>' {files}; exit 1\n[gate services/api]\ntest: exit 1\n";

for (const shell of ["sh", ...(dash ? [dash] : [])]) {
  test(`a folder's checks run inside it, and only when it changed (${path.basename(shell)})`, { skip }, () => {
    const dir = monorepo(CONF);
    write(dir, "apps/web/a.ts", "2\n");
    const web = check(dir, [], shell);
    assert.equal(web.status, 1);
    assert.match(web.stdout, /check lint FAILED in apps\/web/);
    assert.match(web.stdout, /apps\/web\n<\.>/, "it runs in the folder");
    assert.doesNotMatch(web.stdout, /services\/api/);
    write(dir, "services/api/a.go", "2\n");
    assert.match(check(dir, [], shell).stdout, /check test FAILED in services\/api/);
  });
}

test("--fast gives a folder's checks only its own files, by their paths inside it", { skip }, () => {
  const dir = monorepo(CONF);
  assert.match(check(dir, ["--fast", "apps/web/b c.ts", "services/api/a.go"]).stdout, /^<b c\.ts>$/m);
  assert.equal(check(dir, ["--fast", "services/api/a.go"]).stdout, "checks passed: root\n");
});

test("with a clean tree every folder is checked; a change no section covers says nothing was checked", { skip }, () => {
  assert.match(check(monorepo(CONF)).stdout, /FAILED in apps\/web[\s\S]*FAILED in services\/api/);
  const dir = monorepo("[gate apps/web]\ntest: true\n");
  write(dir, "README.md", "2\n");
  const result = check(dir);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^nothing was checked: no section/);
});

test("a section can name more folders that also trigger it; it runs in the first", { skip }, () => {
  const dir = monorepo("[gate apps/web packages/ui]\ntest: pwd; exit 1\n");
  write(dir, "packages/ui/a.ts", "2\n");
  assert.match(check(dir).stdout, /check test FAILED in apps\/web: [^\n]*\n[^\n]*apps\/web\n/);
});

test("a folder name isn't a prefix match: apps/web-admin doesn't trigger apps/web", { skip }, () => {
  const dir = monorepo("[gate]\nall: true\n[gate apps/web]\ntest: exit 1\n");
  write(dir, "apps/web-admin/a.ts", "1\n");
  assert.equal(check(dir).stdout, "checks passed: all\n");
});

test("security: a section can't leave the project, and a missing folder is reported", { skip }, () => {
  for (const folder of ["../out", "/tmp", "apps/../../out", "-x"]) {
    const dir = monorepo(`[gate ${folder}]\ntest: touch pwned\n`);
    const result = check(dir);
    assert.equal(result.status, 1, folder);
    assert.match(result.stdout, /isn't a folder inside the project/);
    assert.ok(!existsSync(path.join(dir, "pwned")));
  }
  assert.match(check(monorepo("[gate apps/gone]\ntest: true\n")).stdout, /line 1: the folder apps\/gone doesn't exist/);
});

test("security: a changed file's name can't run commands or match by accident", { skip }, () => {
  const dir = monorepo("[gate]\nall: true\n[gate apps/web]\ntest: exit 1\n");
  write(dir, "$(touch pwned)/apps/web/a.ts", "1\n");
  assert.equal(check(dir).stdout, "checks passed: all\n");
  assert.ok(!existsSync(path.join(dir, "pwned")));
});
