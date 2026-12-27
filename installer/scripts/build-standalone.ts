import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { INSTALLER_ROOT, KIT_ROOT, listKitFiles, loadManifest } from "../src/core/manifest.js";

/**
 * Packs the installer and the kit into one program per system, for computers without Node.
 * Usage: npm run standalone -- [--out <folder>] [--only linux-x64,darwin-arm64]
 * Writes dayonekit-<system>.gz for each one, and SHA256SUMS.
 */

/** Changing this changes what ships: read Bun's release notes first, and let CI try the programs on every system. */
const BUN = "bun@1.4.5";

/** The names install.sh asks for, and Bun's name for each ("baseline" also runs on processors from before 2013). */
const SYSTEMS: Record<string, string> = {
  "darwin-arm64": "bun-darwin-arm64",
  "darwin-x64": "bun-darwin-x64-baseline",
  "linux-x64": "bun-linux-x64-baseline",
  "linux-arm64": "bun-linux-arm64",
  "linux-x64-musl": "bun-linux-x64-musl-baseline",
  "linux-arm64-musl": "bun-linux-arm64-musl",
  "windows-x64": "bun-windows-x64-baseline",
};

/** Every file the installer reads at runtime, by path from the repository root. */
export function standaloneAssets(): Record<string, string> {
  const files = listKitFiles(loadManifest()).map((file) => [`kit/${file}`, path.join(KIT_ROOT, ...file.split("/"))]);
  return Object.fromEntries([["installer/kit.manifest.json", path.join(INSTALLER_ROOT, "kit.manifest.json")], ...files].map(([name, file]) => [name, readFileSync(file, "utf8")]));
}

function build(out: string, systems: string[]): void {
  const work = mkdtempSync(path.join(os.tmpdir(), "dayonekit-standalone-"));
  try {
    const source = (file: string) => JSON.stringify(path.join(INSTALLER_ROOT, "src", file));
    // The assets must be in place before index.ts starts, and imports run in order.
    writeFileSync(path.join(work, "assets.ts"), `import { embedAssets } from ${source("core/assets.ts")};\nembedAssets(${JSON.stringify(standaloneAssets())});\n`);
    writeFileSync(path.join(work, "dayonekit.ts"), `import "./assets.ts";\nimport ${source("index.ts")};\n`);
    mkdirSync(out, { recursive: true });
    const sums: string[] = [];
    for (const system of systems) {
      const program = path.join(work, system === "windows-x64" ? "dayonekit.exe" : "dayonekit");
      // Without the two "no-autoload" flags the program would run code from the project it's started in.
      const flags = ["--compile", "--minify", "--no-compile-autoload-dotenv", "--no-compile-autoload-bunfig", `--target=${SYSTEMS[system]}`, `--outfile=${program}`];
      const result = spawnSync("npx", ["--yes", BUN, "build", ...flags, path.join(work, "dayonekit.ts")], { cwd: work, stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" });
      if (result.status !== 0) throw new Error(`Bun couldn't build ${system} (exit ${result.status}${result.error ? `, ${result.error.message}` : ""}).`);
      const packed = gzipSync(readFileSync(program), { level: 9 });
      const name = `dayonekit-${system}.gz`;
      writeFileSync(path.join(out, name), packed);
      sums.push(`${createHash("sha256").update(packed).digest("hex")}  ${name}`);
      console.log(`${name}  ${(packed.length / 1e6).toFixed(0)} MB`);
    }
    writeFileSync(path.join(out, "SHA256SUMS"), `${sums.join("\n")}\n`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const option = (name: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
  const systems = option("--only")?.split(",") ?? Object.keys(SYSTEMS);
  const unknown = systems.filter((system) => !Object.hasOwn(SYSTEMS, system));
  if (unknown.length > 0) throw new Error(`Unknown system(s): ${unknown.join(", ")}. Choose from: ${Object.keys(SYSTEMS).join(", ")}.`);
  build(path.resolve(option("--out") ?? path.join(INSTALLER_ROOT, "standalone")), systems);
}
