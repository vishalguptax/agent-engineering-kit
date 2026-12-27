import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { LOGO, TAGLINE } from "../src/brand.js";
import { INSTALLER_ROOT } from "../src/core/manifest.js";
import { tempDir } from "./fixtures.js";

const SCRIPT = path.join(INSTALLER_ROOT, "..", "install.sh");
const skip = process.platform === "win32";
/** Stands in for the real program: answers --version, else says what it was given. */
const PROGRAM = gzipSync('#!/bin/sh\nif [ "$1" = --version ]; then echo 9.9.9; else echo "setup got: $*"; fi\n');
const SYSTEMS = ["darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64", "linux-x64-musl", "linux-arm64-musl"];

let server: Server;
let url = "";
let requests: string[] = [];
let sums = "";
before(async () => {
  server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    const body = request.url === "/SHA256SUMS" ? Buffer.from(sums) : request.url?.endsWith(".gz") ? PROGRAM : null;
    response.writeHead(body ? 200 : 404, { "content-length": body?.length ?? 0 }).end(request.method === "HEAD" ? undefined : body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

function run({ args = [] as string[], env = {} as NodeJS.ProcessEnv, home = tempDir("kit-home-"), script = readFileSync(SCRIPT, "utf8"), digest = createHash("sha256").update(PROGRAM).digest("hex"), shell = "sh" } = {}) {
  sums = SYSTEMS.map((system) => `${digest}  dayonekit-${system}.gz\n`).join("");
  requests = [];
  return new Promise<{ status: number | null; stdout: string; stderr: string; home: string }>((resolve) => {
    // detached: no terminal of its own, like a pipe in CI.
    const child = spawn(shell, ["-s", "--", ...args], { detached: true, env: { PATH: process.env.PATH, HOME: home, TERM: "dumb", DAYONEKIT_VERSION: "9.9.9", DAYONEKIT_DOWNLOAD_URL: url, ...env } });
    let [stdout, stderr] = ["", ""];
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.stdin.on("error", () => undefined); // the script may exit before reading all of itself
    child.stdin.end(script);
    child.on("close", (status) => resolve({ status, stdout, stderr, home }));
  });
}
const program = (home: string) => path.join(home, ".dayonekit/bin/dayonekit");

test("install.sh downloads, checks and installs the program, then passes its arguments on", { skip }, async () => {
  const first = await run({ args: ["--target", "my app", "--yes"] });
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Downloaded DayOneKit 9\.9\.9 .*checksum matches/);
  assert.match(first.stdout, /setup got: --target my app --yes/);
  assert.equal(lstatSync(program(first.home)).mode & 0o777, 0o755);
  assert.deepEqual(readdirSync(path.join(first.home, ".dayonekit/bin")), ["dayonekit"], "no leftovers");
  assert.doesNotMatch(first.stdout, /\u001b/, "no colour codes without a terminal");

  const second = await run({ home: first.home, args: ["--help"] });
  assert.match(second.stdout, /already on this computer/);
  assert.deepEqual(requests, [], "the same version isn't downloaded twice");
});

test("install.sh works in bash too, and without a terminal says how to start the setup", { skip }, async () => {
  const { status, stdout, home } = await run({ shell: "bash" });
  assert.equal(status, 0);
  assert.ok(stdout.includes(`Ready. In your project's folder, run: ${program(home)}`), stdout);
});

test("security: a wrong or missing checksum stops install.sh and nothing is installed", { skip }, async () => {
  const wrong = await run({ digest: "0".repeat(64), args: ["--help"] });
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /doesn't match its published checksum/);
  const missing = await run({ digest: "", args: ["--help"] });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /has no program for this computer/);
  for (const { home, stdout } of [wrong, missing]) {
    assert.ok(!existsSync(path.join(home, ".dayonekit")));
    assert.doesNotMatch(stdout, /setup got/);
  }
});

test("security: install.sh cut off anywhere before its last line runs nothing", { skip }, async () => {
  const lines = readFileSync(SCRIPT, "utf8").trimEnd().split("\n");
  assert.equal(lines.at(-1), 'main "$@"');
  const { stdout, home } = await run({ script: lines.slice(0, -1).join("\n") });
  assert.equal(stdout, "");
  assert.deepEqual(requests, []);
  assert.deepEqual(readdirSync(home), []);
});

test("security: install.sh refuses a version that isn't one, and only uses HTTPS for GitHub", { skip }, async () => {
  const { status, stderr } = await run({ env: { DAYONEKIT_VERSION: "../../evil" } });
  assert.equal(status, 1);
  assert.match(stderr, /isn't a version number/);
  assert.match(readFileSync(SCRIPT, "utf8"), /else curl -fsSL --proto '=https' --proto-redir '=https'/);
});

test("install.sh adds a dayonekit command only in a personal folder on the PATH, and never replaces one", { skip }, async () => {
  const home = tempDir("kit-home-");
  const links = path.join(home, ".local/bin");
  mkdirSync(links, { recursive: true });
  const env = { PATH: `${links}:${process.env.PATH}` };
  assert.match((await run({ home, env })).stdout, /run: dayonekit$/m);
  assert.equal(readlinkSync(path.join(links, "dayonekit")), program(home));

  const other = tempDir("kit-home-");
  mkdirSync(path.join(other, ".local/bin"), { recursive: true });
  writeFileSync(path.join(other, ".local/bin/dayonekit"), "mine");
  await run({ home: other, env: { PATH: `${path.join(other, ".local/bin")}:${process.env.PATH}` } });
  assert.equal(readFileSync(path.join(other, ".local/bin/dayonekit"), "utf8"), "mine");
});

test("install.sh and the setup show the same logo and tagline", () => {
  const shown = readFileSync(SCRIPT, "utf8").replace(/\$\{\w+\}/g, "");
  for (const row of [...LOGO, TAGLINE]) assert.ok(shown.includes(row.trimEnd()), row);
});
