import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

/** Changing this changes what ships: read Bun's release notes, update every integrity below, and let CI try the programs. */
const BUN_VERSION = "1.4.5";

/**
 * The names install.sh asks for, with Bun's npm package for each ("baseline" also runs on processors from before 2013)
 * and its integrity from the npm registry, so a changed package can't get into a program.
 */
const SYSTEMS: Record<string, { bun: string; integrity: string }> = {
  "darwin-arm64": { bun: "darwin-aarch64", integrity: "sha512-4MIFXHmctH2EhAxLXm2/qxNtv17dFtLJylvaOCsrgq6KSqHTs6eW5YSrJjRbJxYUJaR901fsN8JfZOa+CsWpWQ==" },
  "darwin-x64": { bun: "darwin-x64-baseline", integrity: "sha512-zqfLA5A4B+hYMh5WYzYSot3uZ06FzhdP0OEwQisEzdirYtXGj5cQFlfy31BGfNsAsk1Gd/w/OxJ/jqqJ3cMclw==" },
  "linux-x64": { bun: "linux-x64-baseline", integrity: "sha512-s8yMwYcFnnrA178gji0gZbkE2WVDej/Ti1x770oPfihxyRxSMNhGhiAQNXV53aDeraZxksdvKV/RAdQBCd0qPA==" },
  "linux-arm64": { bun: "linux-aarch64", integrity: "sha512-4BXmsSKnjOrlGWqZV4x/oWa7AVoR+B6lCXddMzOAXBIm3t50eslg9wb66gmtW1AamEQ1l1CDvmmruysEhqOWMg==" },
  "linux-x64-musl": { bun: "linux-x64-musl-baseline", integrity: "sha512-cWJhU8h0+MiUgpSt99sQhjxLIIosKEcKYdtKddohokUvAuN6jKOy7g7+QDTZTXtwHxz93wL3BX+L6wXVPDUH3A==" },
  "linux-arm64-musl": { bun: "linux-aarch64-musl", integrity: "sha512-XCNc+WvvMAdNNb+OWTogpy+N9wm62fkVeEVLb6how0RZhW5LPi6c7BlkeVCuWps7XjEl2saFpHFa20/1E+PAHg==" },
  "windows-x64": { bun: "windows-x64-baseline", integrity: "sha512-/U3Dc74uGqE6EUqef7mPtg9KwJs7iJH4JHRMfIZIn18MrJh6Xz4gVvWDXRvzCL2j8wPlTnJVyrO4n7Qq4uM7TQ==" },
};

/** Downloads one of Bun's packages, checks it, and returns the program inside. */
async function verifiedBun(system: string, work: string): Promise<string> {
  const { bun, integrity } = SYSTEMS[system];
  const folder = path.join(work, `bun-${system}`);
  const program = path.join(folder, "package/bin", system === "windows-x64" ? "bun.exe" : "bun");
  if (existsSync(program)) return program;
  const url = `https://registry.npmjs.org/@oven/bun-${bun}/-/bun-${bun}-${BUN_VERSION}.tgz`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't download ${url}: HTTP ${response.status}`);
  const packed = Buffer.from(await response.arrayBuffer());
  const actual = `sha512-${createHash("sha512").update(packed).digest("base64")}`;
  if (actual !== integrity) throw new Error(`${url} doesn't match its pinned integrity (got ${actual}).`);
  mkdirSync(folder);
  const result = spawnSync("tar", ["-xz", "-C", folder], { input: packed, stdio: ["pipe", "ignore", "inherit"] });
  if (result.status !== 0 || !existsSync(program)) throw new Error(`Couldn't unpack ${url}.`);
  return program;
}

/** Bun for the computer that builds. */
function buildHost(): string {
  const host = `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`;
  if (!Object.hasOwn(SYSTEMS, host)) throw new Error(`The programs can't be built on ${host}.`);
  return host;
}

/** Every file the installer reads at runtime, by path from the repository root. */
export function standaloneAssets(): Record<string, string> {
  const files = listKitFiles(loadManifest()).map((file) => [`kit/${file}`, path.join(KIT_ROOT, ...file.split("/"))]);
  return Object.fromEntries([["installer/kit.manifest.json", path.join(INSTALLER_ROOT, "kit.manifest.json")], ...files].map(([name, file]) => [name, readFileSync(file, "utf8")]));
}

async function build(out: string, systems: string[]): Promise<void> {
  const work = mkdtempSync(path.join(os.tmpdir(), "dayonekit-standalone-"));
  try {
    const source = (file: string) => JSON.stringify(path.join(INSTALLER_ROOT, "src", file));
    // The assets must be in place before index.ts starts, and imports run in order.
    writeFileSync(path.join(work, "assets.ts"), `import { embedAssets } from ${source("core/assets.ts")};\nembedAssets(${JSON.stringify(standaloneAssets())});\n`);
    writeFileSync(path.join(work, "dayonekit.ts"), `import "./assets.ts";\nimport ${source("index.ts")};\n`);
    mkdirSync(out, { recursive: true });
    const compiler = await verifiedBun(buildHost(), work);
    const sums: string[] = [];
    for (const system of systems) {
      const program = path.join(work, system === "windows-x64" ? "dayonekit.exe" : "dayonekit");
      // Without the two "no-autoload" flags the program would run code from the project it's started in.
      const flags = ["--compile", "--minify", "--no-compile-autoload-dotenv", "--no-compile-autoload-bunfig", `--target=bun-${SYSTEMS[system].bun}`, `--compile-executable-path=${await verifiedBun(system, work)}`, `--outfile=${program}`];
      const result = spawnSync(compiler, ["build", ...flags, path.join(work, "dayonekit.ts")], { cwd: work, stdio: ["ignore", "ignore", "inherit"] });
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
  await build(path.resolve(option("--out") ?? path.join(INSTALLER_ROOT, "standalone")), systems);
}
