import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { INSTALLER_ROOT } from "../src/core/manifest.js";
import { LOGO, TAGLINE } from "../src/brand.js";
import { tempDir } from "./fixtures.js";

const SCRIPT = readFileSync(path.join(INSTALLER_ROOT, "..", "install.ps1"), "utf8");
const isWindows = process.platform === "win32";
const skip = !isWindows;
/** Windows PowerShell 5.1 comes with Windows; PowerShell 7 is tried too where it's installed. */
const SHELLS = isWindows ? ["powershell", "pwsh"].filter((shell) => spawnSync("where", [shell]).status === 0) : [];
const NAME = "dayonekit-windows-x64.gz";

let server: Server;
let url = "";
let program: Buffer;
let script = SCRIPT;
let served: Buffer;
let sums = "";

before(async () => {
  if (skip) return;
  // Stands in for the real program: answers --version, else says what it was given.
  const exe = path.join(tempDir("kit-exe-"), "program.exe");
  const source = 'public class P { public static int Main(string[] a) { if (a.Length == 1 && a[0] == "--version") System.Console.WriteLine("9.9.9"); else System.Console.WriteLine("setup got: " + string.Join(" ", a)); return 0; } }';
  const built = spawnSync("powershell", ["-NoProfile", "-Command", `Add-Type -TypeDefinition '${source}' -OutputAssembly '${exe}' -OutputType ConsoleApplication`], { encoding: "utf8" });
  assert.ok(existsSync(exe), built.stderr);
  program = readFileSync(exe);
  server = createServer((request, response) => {
    // GitHub Pages doesn't know .ps1 and sends it as plain bytes.
    const body = request.url === "/install.ps1" ? Buffer.from(script) : request.url === "/SHA256SUMS" ? Buffer.from(sums) : request.url === `/${NAME}` ? served : null;
    response.writeHead(body ? 200 : 404, { "content-type": "application/octet-stream", "content-length": body?.length ?? 0 }).end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server?.closeAllConnections?.();
  server?.close();
});

function run({ shell = "powershell", args = "", env = {} as NodeJS.ProcessEnv, home = tempDir("kit home "), content = program, digest = "", text = SCRIPT } = {}) {
  script = text;
  served = gzipSync(content);
  sums = `${"0".repeat(64)}  dayonekit-linux-x64.gz\n${digest || createHash("sha256").update(served).digest("hex")}  ${NAME}\n`;
  const command = args === "" ? `irm ${url}/install.ps1 | iex` : `& ([scriptblock]::Create((irm ${url}/install.ps1))) ${args}`;
  return new Promise<{ status: number | null; stdout: string; stderr: string; home: string }>((resolve, reject) => {
    const child = spawn(shell, ["-NoProfile", "-Command", command], { env: { ...process.env, DAYONEKIT_HOME: home, DAYONEKIT_VERSION: "9.9.9", DAYONEKIT_DOWNLOAD_URL: url, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (data) => (stdout += data));
    child.stderr.on("data", (data) => (stderr += data));
    child.on("error", reject);
    // PowerShell wraps long errors at the width of the window.
    child.on("close", (status) => resolve({ status, stdout, stderr: stderr.replace(/\r?\n/g, " ").replace(/\s+/g, " "), home }));
  });
}
const installed = (home: string) => path.join(home, "bin/dayonekit.exe");

test("install.ps1 is ASCII, because Windows PowerShell reads other text wrongly", () => {
  assert.doesNotMatch(SCRIPT, /[^\x00-\x7f]/);
});

test("install.ps1 downloads, checks and installs the program, then passes its arguments on", { skip }, async () => {
  for (const shell of SHELLS) {
    const { status, stdout, stderr, home } = await run({ shell, args: '--target "a b" --yes' });
    assert.equal(status, 0, stderr);
    assert.match(stdout, /checksum matches/);
    assert.match(stdout, /setup got: --target a b --yes/, shell);
    assert.deepEqual(readFileSync(installed(home)), program);
    assert.deepEqual(readdirSync(path.join(home, "bin")), ["dayonekit.exe"], "nothing is left beside it");

    const again = await run({ shell, home });
    assert.match(again.stdout, /9\.9\.9 is already on this computer/);
    assert.match(again.stdout, /Ready\. In your project's folder, run: & ".*dayonekit\.exe"/, "without a terminal it says how to start");
  }
});

test("security: a wrong or missing checksum stops install.ps1 and nothing is installed", { skip }, async () => {
  const wrong = await run({ digest: "f".repeat(64) });
  assert.notEqual(wrong.status, 0);
  assert.match(wrong.stderr, /doesn't match its published checksum/);
  assert.ok(!existsSync(installed(wrong.home)));

  const missing = await run({ digest: "x  other-file\r\n" });
  assert.notEqual(missing.status, 0);
  assert.ok(!existsSync(installed(missing.home)));
});

test("security: install.ps1 cut off anywhere runs nothing", { skip }, async () => {
  const code = SCRIPT.search(/^& \{/m); // a checkout on Windows can have \r\n line ends
  assert.ok(code > 0);
  const cuts = [0.1, 0.4, 0.7, 0.95].map((part) => code + 4 + Math.floor((SCRIPT.length - code - 4) * part));
  const results = await Promise.all(
    cuts.map((cut) => {
      const file = path.join(tempDir("kit-cut-"), "cut.ps1");
      const home = tempDir("kit-home-");
      writeFileSync(file, SCRIPT.slice(0, cut));
      const result = spawnSync("powershell", ["-NoProfile", "-Command", `Get-Content -Raw '${file}' | iex`], { encoding: "utf8", env: { ...process.env, DAYONEKIT_HOME: home, DAYONEKIT_VERSION: "9.9.9", DAYONEKIT_DOWNLOAD_URL: url } });
      return { ...result, home };
    }),
  );
  for (const { status, stdout, home } of results) {
    assert.notEqual(status, 0);
    assert.equal(stdout.trim(), "");
    assert.deepEqual(readdirSync(home), []);
  }
});

test("security: install.ps1 refuses a version that isn't one", { skip }, async () => {
  const { status, stderr, home } = await run({ env: { DAYONEKIT_VERSION: "1/../../x" } });
  assert.notEqual(status, 0);
  assert.match(stderr, /isn't a version number/);
  assert.deepEqual(readdirSync(home), []);
});

test("a download that fails says why, and a new program that can't start never replaces a working one", { skip }, async () => {
  const gone = await run({ env: { DAYONEKIT_DOWNLOAD_URL: `${url}/nowhere` } });
  assert.notEqual(gone.status, 0);
  assert.match(gone.stderr, /Couldn't download DayOneKit 9\.9\.9: .*404.*Nothing in your project was changed/);

  const home = tempDir("kit-home-");
  mkdirSync(path.join(home, "bin"));
  writeFileSync(installed(home), program);
  const broken = await run({ home, content: Buffer.from("not a program"), env: { DAYONEKIT_VERSION: "10.0.0" } });
  assert.notEqual(broken.status, 0);
  assert.match(broken.stderr, /doesn't start on this computer/);
  assert.deepEqual(readFileSync(installed(home)), program);
  assert.deepEqual(readdirSync(path.join(home, "bin")), ["dayonekit.exe"]);
});

test("install.ps1 and the setup show the same logo and tagline", () => {
  const rows = SCRIPT.match(/\$logo = (.+)/)![1].match(/'[^']+'/g)!.map((row) => row.slice(1, -1).replaceAll("#", "█").replaceAll("^", "▀").replaceAll("_", "▄"));
  assert.deepEqual(rows, LOGO);
  assert.ok(SCRIPT.includes(TAGLINE));
});
