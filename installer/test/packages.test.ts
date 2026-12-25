import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { suggestChecks } from "../src/core/suggest-checks.js";
import { KIT_ROOT, loadManifest } from "../src/core/manifest.js";
import { findPackages } from "../src/core/packages.js";
import { scan } from "../src/core/scan.js";
import { projectTarget } from "../src/core/target.js";
import { describeScan } from "../src/terminal.js";
import { defaultTools } from "../src/tools/detect.js";
import { makeFixture, tempDir } from "./fixtures.js";

const manifest = loadManifest();

function project(files: Record<string, string>): string {
  const dir = makeFixture("empty");
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), content);
  }
  return dir;
}

const pkg = (scripts: object, more: object = {}) => JSON.stringify({ scripts, ...more });
const checksOf = (files: Record<string, string>) => suggestChecks(projectTarget(project(files)));

const MONOREPO = {
  "package.json": pkg({}),
  "pnpm-lock.yaml": "",
  "pnpm-workspace.yaml": "packages:\n  - apps/*\n  - packages/*\n",
  "apps/web/package.json": pkg({ lint: "eslint .", test: "vitest" }, { dependencies: { react: "19" } }),
  "packages/ui/package.json": pkg({ test: "vitest" }, {}),
  "packages/tokens/package.json": pkg({}),
  "services/api/go.mod": "module api\n",
  "services/ml/pyproject.toml": "[tool.pytest.ini_options]\n[tool.ruff]\n",
  "services/ml/tests/test_a.py": "",
  "services/ml/uv.lock": "",
};

test("finds every package of a mixed monorepo, declared in a workspace or not", () => {
  assert.deepEqual(findPackages(project(MONOREPO)), ["apps/web", "packages/tokens", "packages/ui", "services/api", "services/ml"]);
});

test("package discovery skips dependencies, examples, tests, hidden folders, symlinks and a package's insides", () => {
  const dir = project({
    "package.json": "{}",
    "node_modules/x/package.json": "{}",
    "vendor/y/go.mod": "",
    "examples/z/package.json": "{}",
    "test/fixtures/package.json": "{}",
    ".hidden/package.json": "{}",
    "android/build.gradle": "",
    "apps/web/package.json": "{}",
    "apps/web/e2e/package.json": "{}",
  });
  const outside = project({ "package.json": "{}" });
  symlinkSync(outside, path.join(dir, "apps/linked"));
  assert.deepEqual(findPackages(dir), ["apps/web"]);
});

test("each package's checks get their own section", () => {
  assert.equal(
    checksOf(MONOREPO),
    [
      "[fast apps/web]\nlint: pnpm lint\n",
      "[gate apps/web]\ntest: pnpm test\n",
      "[gate packages/ui]\ntest: pnpm test\n",
      "[fast services/api]\nvet: go vet ./...\n",
      "[gate services/api]\ntest: go test ./...\n",
      "[fast services/ml]\nlint: uv run ruff check .\n",
      "[gate services/ml]\ntest: uv run pytest\n",
    ].join("\n"),
  );
});

test("a workspace's root script covers its packages, so they aren't checked twice", () => {
  const files = { ...MONOREPO, "package.json": pkg({ test: "turbo run test" }) };
  const checks = checksOf(files);
  assert.match(checks, /^\[gate\]\ntest: pnpm test\n/);
  assert.match(checks, /\[fast apps\/web\]\nlint: pnpm lint/);
  assert.doesNotMatch(checks, /\[gate apps\/web/);
  assert.match(checks, /\[gate services\/api\]/, "another language isn't covered");
});

test("Python: only the tools the project shows it uses, through its own runner", () => {
  assert.equal(checksOf({ "pyproject.toml": "[project]\nname = 'a'\n" }), "");
  assert.equal(checksOf({ "requirements.txt": "pytest==8\n", "tests/test_a.py": "" }), "[gate]\ntest: python3 -m pytest\n");
  assert.equal(checksOf({ "pyproject.toml": "[tool.mypy]\n", "poetry.lock": "" }), "[fast]\ntypecheck: poetry run mypy .\n");
  assert.equal(checksOf({ "requirements.txt": "pytest\n" }), "", "pytest fails when there are no tests yet");
});

test("Go, Rust, Java and .NET get their standard commands", () => {
  assert.equal(checksOf({ "go.mod": "module a\n", ".golangci.yml": "" }), "[fast]\nvet: go vet ./...\nlint: golangci-lint run\n\n[gate]\ntest: go test ./...\n");
  assert.equal(checksOf({ "Cargo.toml": "[package]\n" }), "[fast]\ncheck: cargo check\n\n[gate]\ntest: cargo test\n");
  assert.equal(checksOf({ "Cargo.toml": "[workspace]\nmembers = ['crates/*']\n", "crates/a/Cargo.toml": "[package]\n" }), "[fast]\ncheck: cargo check --workspace\n\n[gate]\ntest: cargo test --workspace\n");
  assert.equal(checksOf({ "pom.xml": "", mvnw: "", "core/pom.xml": "" }), "[gate]\ntest: ./mvnw -q test\n");
  assert.equal(checksOf({ "build.gradle.kts": "" }), "[gate]\ntest: gradle test\n");
  assert.equal(checksOf({ "App.sln": "", "src/App/App.csproj": "" }), "[gate]\ntest: dotnet test\n");
});

test("a project's own scripts or Makefile win over the language's defaults", () => {
  assert.equal(checksOf({ "go.mod": "module a\n", Makefile: "test:\n\tgo test -race ./...\n" }), "[gate]\ntest: make test\n");
  assert.equal(checksOf({ "go.mod": "module a\n", "package.json": pkg({ test: "vitest" }) }), "[fast]\nvet: go vet ./...\n\n[gate]\ntest: npm run test\ngo-test: go test ./...\n");
});

test("security: a folder name that checks.conf can't hold safely is left out", () => {
  const names = ["we b", "a]b", "-x", "new\nline", "$(touch pwned)"];
  for (const name of names) assert.equal(checksOf({ [`${name}/go.mod`]: "module a\n" }), "", JSON.stringify(name));
});

test("suggested folder checks are accepted by check.sh", { skip: process.platform === "win32" }, () => {
  const dir = project({ "apps/web/package.json": pkg({ test: "exit 0" }), ".agent-kit/x": "" });
  writeFileSync(path.join(dir, ".agent-kit/checks.conf"), suggestChecks(projectTarget(dir)));
  const result = spawnSync("sh", [path.join(KIT_ROOT, "checks/check.sh")], { cwd: dir, encoding: "utf8" });
  assert.equal(result.stdout, "checks passed: test (apps/web)\n");
});

test("the scan lists the packages, and uses their frameworks and AI tools", () => {
  const dir = project({ ...MONOREPO, "apps/web/.cursor/rules/a.mdc": "" });
  const result = scan(manifest, projectTarget(dir), tempDir("kit-home-"));
  assert.equal(result.hasFrontend, true);
  assert.deepEqual(result.tools.inProject, ["cursor"]);
  assert.deepEqual(defaultTools("project", dir, undefined), ["cursor"]);
  assert.deepEqual(result.packages.map((p) => [p.path, p.stack.join()]).slice(0, 1), [["apps/web", "JavaScript/Node.js (pnpm)"]]);
  assert.match(describeScan(result).join("\n"), /Packages +apps\/web: JavaScript\/Node\.js \(pnpm\)[\s\S]*services\/api: Go[\s\S]*services\/ml: Python/);
});

test("security: a package whose project file is a symlink is skipped, not followed", { skip: process.platform === "win32" }, () => {
  const dir = project({ "services/api/go.mod": "module a\n", "shared.json": pkg({ test: "vitest" }), "apps/web/a.ts": "" });
  symlinkSync("../../shared.json", path.join(dir, "apps/web/package.json"));
  assert.equal(suggestChecks(projectTarget(dir)), "[fast services/api]\nvet: go vet ./...\n\n[gate services/api]\ntest: go test ./...\n");
});
