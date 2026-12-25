import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
const STACK_MARKERS = [
    ["package.json", "JavaScript/Node.js"],
    ["tsconfig.json", "TypeScript"],
    ["pyproject.toml", "Python"],
    ["requirements.txt", "Python"],
    ["go.mod", "Go"],
    ["Cargo.toml", "Rust"],
    ["pom.xml", "Java (Maven)"],
    [/^build\.gradle(\.kts)?$/, "Java/Kotlin (Gradle)"],
    [/\.(csproj|slnx?)$/, ".NET"],
    ["Gemfile", "Ruby"],
    ["composer.json", "PHP"],
    ["pubspec.yaml", "Dart/Flutter"],
    ["Package.swift", "Swift"],
    ["mix.exs", "Elixir"],
];
const LOCKFILES = [
    ["pnpm-lock.yaml", "pnpm"],
    ["yarn.lock", "yarn"],
    ["bun.lockb", "bun"],
    ["bun.lock", "bun"],
    ["package-lock.json", "npm"],
];
/** Folders that hold other people's code, build output or samples, not packages of this project. */
const NOT_PACKAGES = new Set(["node_modules", "vendor", "third_party", "dist", "build", "out", "target", "venv", "docs", "examples", "example", "samples", "fixtures", "templates", "test", "tests", "e2e", "android", "ios"]);
const MAX_DEPTH = 3;
/**
 * The packages of a monorepo: folders up to three levels down with their own project file (package.json, go.mod, …),
 * as sorted POSIX paths. Looking at the files works for every workspace tool, and for repositories without one.
 */
export function findPackages(root) {
    const found = [];
    const walk = (rel, depth) => {
        // Symlinks aren't directories here, so the walk never leaves the project.
        const folders = readdirSync(path.join(root, rel), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !NOT_PACKAGES.has(e.name));
        for (const { name } of folders) {
            const child = path.posix.join(rel, name);
            let isPackage;
            try {
                isPackage = detectStack(path.join(root, child)).some((label) => label !== "TypeScript");
                if (!isPackage && depth < MAX_DEPTH)
                    walk(child, depth + 1);
            }
            catch {
                continue; // A folder this user can't read has nothing to suggest.
            }
            if (isPackage)
                found.push(child);
        }
    };
    walk("", 1);
    return found.sort();
}
/** The stacks a folder's own files show. A package without a lockfile uses its repository's package manager. */
export function detectStack(dir, repository = dir) {
    const files = readdirSync(dir);
    const labels = new Set();
    for (const [marker, label] of STACK_MARKERS) {
        if (files.some((f) => (typeof marker === "string" ? f === marker : marker.test(f))))
            labels.add(label);
    }
    const manager = packageManager(dir) ?? packageManager(repository);
    if (manager && labels.has("JavaScript/Node.js")) {
        labels.delete("JavaScript/Node.js");
        labels.add(`JavaScript/Node.js (${manager})`);
    }
    return [...labels];
}
/** The JS package manager, from the lockfile; null if there is none. */
export function packageManager(dir) {
    return LOCKFILES.find(([file]) => existsSync(path.join(dir, file)))?.[1] ?? null;
}
