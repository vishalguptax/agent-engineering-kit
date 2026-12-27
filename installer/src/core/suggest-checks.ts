import path from "node:path";
import { existsSync, readdirSync } from "node:fs";
import { findPackages } from "./packages.js";
import { PathSafetyError } from "./paths.js";
import { projectScripts } from "./scan.js";
import { readTargetFile, type Target } from "./target.js";

interface Check {
  tier: "fast" | "gate";
  name: string;
  command: string;
  language: "js" | "make" | "python" | "go" | "rust" | "java" | "dotnet";
}

/** checks.conf splits folder names on spaces, and a cloned project chooses its names, so only plain ones are used. */
const PLAIN_FOLDER = /^(?!-)[\w@.+-]+(\/(?!-)[\w@.+-]+)*$/;

/**
 * Check commands found in the project: its own scripts or Makefile first, then the standard commands of the languages
 * it uses. A monorepo's packages each get their own section, except where a root command already covers them.
 * `folder` is the target's place in a larger project whose checks.conf the lines are for.
 */
export function suggestChecks(target: Target, folder = ""): string {
  if (folder !== "") return PLAIN_FOLDER.test(folder) ? section(folder, checksIn(target, path.resolve(target.root, path.relative(folder, "")))).join("\n") : "";
  const root = checksIn(target, target.root);
  const sections = [...section("", root)];
  for (const rel of findPackages(target.root).filter((name) => PLAIN_FOLDER.test(name))) {
    try {
      const own = checksIn({ mode: "project", root: path.join(target.root, rel) }, target.root);
      sections.push(...section(rel, own.filter((check) => !isCovered(target, root, check))));
    } catch (error) {
      if (!(error instanceof PathSafetyError)) throw error; // Its project file is a symlink, which isn't followed.
    }
  }
  return sections.join("\n");
}

function section(folder: string, checks: Check[]): string[] {
  return (["fast", "gate"] as const).flatMap((tier) => {
    const lines = checks.filter((c) => c.tier === tier).map((c) => `${c.name}: ${c.command}\n`);
    return lines.length > 0 ? [`[${tier}${folder && ` ${folder}`}]\n${lines.join("")}`] : [];
  });
}

/** Whether the root's own check of the same name already runs for every package in that language. */
function isCovered(target: Target, root: Check[], { name, language }: Check): boolean {
  if (!root.some((c) => c.name === name && c.language === language)) return false;
  switch (language) {
    case "js":
      return existsSync(path.join(target.root, "pnpm-workspace.yaml")) || /"workspaces"\s*:/.test(readTargetFile(target, "package.json") ?? "");
    case "rust":
      return isCargoWorkspace(target);
    case "go":
      return false; // "./..." stops at another go.mod.
    default:
      return true;
  }
}

export function checksIn(target: Target, repository: string): Check[] {
  const { scripts, makeTargets } = projectScripts(target, repository);
  const checks: Check[] = [];
  const pick = (tier: Check["tier"], name: string, candidates: string[]) => {
    const script = candidates.find((c) => scripts.has(c));
    if (script) checks.push({ tier, name, command: scripts.get(script)!, language: "js" });
  };
  pick("fast", "format", ["format:check", "fmt:check", "check:format"]);
  pick("fast", "lint", ["lint"]);
  pick("fast", "typecheck", ["typecheck", "type-check", "check-types", "tsc"]);
  pick("gate", "test", ["test"]);
  pick("gate", "build", ["build"]);
  if (checks.length === 0) {
    for (const name of ["lint", "typecheck", "check", "test"].filter((t) => makeTargets.includes(t))) {
      checks.push({ tier: name === "lint" || name === "typecheck" ? "fast" : "gate", name, command: `make ${name}`, language: "make" });
    }
    if (checks.length > 0) return checks;
  }
  for (const check of languageChecks(target)) {
    const isTaken = checks.some((c) => c.name === check.name);
    checks.push(isTaken ? { ...check, name: `${check.language}-${check.name}` } : check);
  }
  return checks;
}

/** Each language's standard commands, only for tools the project's files show it uses. */
function languageChecks(target: Target): Check[] {
  const files = readdirSync(target.root);
  const has = (pattern: RegExp) => files.some((file) => pattern.test(file));
  const checks: Check[] = [];

  if (has(/^(pyproject\.toml|requirements.*\.txt)$/)) {
    const declared = files.filter((file) => /^(pyproject\.toml|requirements.*\.txt)$/.test(file)).map((file) => readTargetFile(target, file)).join("\n");
    const run = has(/^uv\.lock$/) ? "uv run" : has(/^poetry\.lock$/) ? "poetry run" : "python3 -m";
    const add = (tier: Check["tier"], name: string, command: string) => checks.push({ tier, name, command: `${run} ${command}`, language: "python" });
    if (has(/^\.?ruff\.toml$/) || /\bruff\b/.test(declared)) add("fast", "lint", "ruff check .");
    if (has(/^mypy\.ini$/) || /\bmypy\b/.test(declared)) add("fast", "typecheck", "mypy .");
    // pytest fails when it finds no tests, which would block a new project's first commit.
    if ((has(/^pytest\.ini$/) || /\bpytest\b/.test(declared)) && has(/^(tests?|test_.*\.py)$/)) add("gate", "test", "pytest");
  }
  if (has(/^go\.mod$/)) {
    checks.push({ tier: "fast", name: "vet", command: "go vet ./...", language: "go" });
    if (has(/^\.golangci\.(ya?ml|toml|json)$/)) checks.push({ tier: "fast", name: "lint", command: "golangci-lint run", language: "go" });
    checks.push({ tier: "gate", name: "test", command: "go test ./...", language: "go" });
  }
  if (has(/^Cargo\.toml$/)) {
    const all = isCargoWorkspace(target) ? " --workspace" : "";
    checks.push({ tier: "fast", name: "check", command: `cargo check${all}`, language: "rust" }, { tier: "gate", name: "test", command: `cargo test${all}`, language: "rust" });
  }
  if (has(/^pom\.xml$/)) {
    checks.push({ tier: "gate", name: "test", command: `${has(/^mvnw$/) ? "./mvnw" : "mvn"} -q test`, language: "java" });
  } else if (has(/^build\.gradle(\.kts)?$/)) {
    checks.push({ tier: "gate", name: "test", command: `${has(/^gradlew$/) ? "./gradlew" : "gradle"} test`, language: "java" });
  }
  if (has(/\.(csproj|slnx?)$/)) checks.push({ tier: "gate", name: "test", command: "dotnet test", language: "dotnet" });
  return checks;
}

function isCargoWorkspace(target: Target): boolean {
  return /^\[workspace\]/m.test(readTargetFile(target, "Cargo.toml") ?? "");
}
