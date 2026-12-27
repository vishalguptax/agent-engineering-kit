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
let served = PROGRAM;
/** Settles when the client of a /slow download goes away. */
let slowClosed: Promise<void> = Promise.resolve();
let onRequest: (request: string) => void = () => undefined;
before(async () => {
  server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    if (request.method === "GET" && request.url?.startsWith("/slow/dayonekit")) {
      slowClosed = new Promise((resolve) => response.on("close", resolve));
      response.writeHead(200, { "content-length": 1e9 }).write("x");
      onRequest(request.url);
      return;
    }
    const file = request.url?.replace(/^\/slow/, "");
    const body = file === "/SHA256SUMS" ? Buffer.from(sums) : file?.startsWith("/dayonekit-") ? served : null;
    response.writeHead(body ? 200 : 404, { "content-length": body?.length ?? 0 }).end(request.method === "HEAD" ? undefined : body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.closeAllConnections?.();
  server.close();
});

function run({ args = [] as string[], env = {} as NodeJS.ProcessEnv, home = tempDir("kit-home-"), script = readFileSync(SCRIPT, "utf8"), digest = createHash("sha256").update(PROGRAM).digest("hex"), shell = "sh", cancelOn = "" } = {}) {
  sums = SYSTEMS.map((system) => `${digest}  dayonekit-${system}.gz\n`).join("");
  requests = [];
  return new Promise<{ status: number | null; stdout: string; stderr: string; home: string }>((resolve) => {
    // detached: no terminal of its own, like a pipe in CI.
    const child = spawn(shell, ["-s", "--", ...args], { detached: true, env: { PATH: process.env.PATH, HOME: home, TERM: "dumb", DAYONEKIT_VERSION: "9.9.9", DAYONEKIT_DOWNLOAD_URL: url, ...env } });
    onRequest = (request) => {
      if (cancelOn !== "" && request.startsWith(cancelOn)) setTimeout(() => child.kill("SIGTERM"), 200);
    };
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

test("install.sh finds the latest version from where GitHub redirects, and explains when it can't", { skip }, async () => {
  const latest = async (answer: string) => {
    const bin = tempDir("kit-bin-");
    const real = (process.env.PATH ?? "").split(path.delimiter).map((dir) => path.join(dir, "curl")).find((file) => existsSync(file));
    writeFileSync(path.join(bin, "curl"), `#!/bin/sh\ncase "$*" in *https://github.com/vishalguptax/dayonekit/releases/latest*) ${answer} ;; *) exec "${real}" "$@" ;; esac\n`, { mode: 0o755 });
    return run({ env: { DAYONEKIT_VERSION: "", PATH: `${bin}:${process.env.PATH}` }, args: ["--help"] });
  };
  const found = await latest("printf https://github.com/vishalguptax/dayonekit/releases/tag/v9.9.9");
  assert.equal(found.status, 0, found.stderr);
  assert.match(found.stdout, /Downloaded DayOneKit 9\.9\.9/);
  for (const [answer, message] of [["printf https://github.com/vishalguptax/dayonekit/releases", /Couldn't find a DayOneKit release/], ["exit 6", /Couldn't reach GitHub/]] as const) {
    const { status, stderr, home } = await latest(answer);
    assert.equal(status, 1);
    assert.match(stderr, message);
    assert.ok(!existsSync(path.join(home, ".dayonekit")));
  }
});

test("install.sh picks the program by the C library in use, not by a musl loader that happens to be installed", { skip }, async () => {
  for (const [ldd, asset] of [["ldd (Ubuntu GLIBC 2.39) 2.39", "linux-x64"], ["musl libc (x86_64)", "linux-x64-musl"]]) {
    const bin = tempDir("kit-bin-");
    writeFileSync(path.join(bin, "uname"), '#!/bin/sh\nif [ "$1" = -m ]; then echo x86_64; else echo Linux; fi\n', { mode: 0o755 });
    writeFileSync(path.join(bin, "ldd"), `#!/bin/sh\necho "${ldd}" >&2\nexit 1\n`, { mode: 0o755 });
    await run({ env: { PATH: `${bin}:${process.env.PATH}` }, args: ["--help"] });
    assert.ok(requests.includes(`GET /dayonekit-${asset}.gz`), `${ldd}: ${requests}`);
  }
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

test("security: install.sh cut off anywhere runs nothing", { skip }, async () => {
  const whole = readFileSync(SCRIPT, "utf8").trimEnd();
  const mainCall = whole.lastIndexOf('main "$@"');
  for (const end of [1000, mainCall, mainCall + 4, mainCall + 6, whole.length - 2, whole.length - 1]) {
    const { stdout, home } = await run({ script: whole.slice(0, end), args: ["--yes"] });
    assert.equal(stdout, "", `cut at ${end} of ${whole.length}`);
    assert.deepEqual(requests, []);
    assert.deepEqual(readdirSync(home), []);
  }
});

test("a download that fails says why, and a new program that can't start never replaces a working one", { skip }, async () => {
  const gone = await run({ env: { DAYONEKIT_DOWNLOAD_URL: `${url}/nowhere` }, args: ["--help"] });
  assert.equal(gone.status, 1);
  assert.match(gone.stderr, /404/);

  const { home } = await run({ args: ["--help"] });
  const working = readFileSync(program(home), "utf8").replace("9.9.9", "9.9.8");
  writeFileSync(program(home), working);
  served = gzipSync("#!/bin/sh\necho >&2\necho 'libstdc++.so.6: not found' >&2\nexit 127\n");
  try {
    const broken = await run({ home, digest: createHash("sha256").update(served).digest("hex"), args: ["--help"] });
    assert.equal(broken.status, 1);
    assert.match(broken.stderr, /libstdc\+\+\.so\.6: not found/);
    assert.equal(readFileSync(program(home), "utf8"), working);
    assert.deepEqual(readdirSync(path.join(home, ".dayonekit/bin")), ["dayonekit"], "no leftovers");
  } finally {
    served = PROGRAM;
  }
});

test("cancelling a download stops curl and leaves nothing behind", { skip }, async () => {
  const cancelled = await run({ env: { DAYONEKIT_DOWNLOAD_URL: `${url}/slow` }, cancelOn: "/slow/dayonekit" });
  assert.equal(cancelled.status, 1);
  assert.match(cancelled.stderr, /Cancelled\./);
  await Promise.race([slowClosed, new Promise((_, reject) => setTimeout(() => reject(new Error("curl is still downloading")), 3000).unref())]);
  assert.ok(!existsSync(path.join(cancelled.home, ".dayonekit")));
});

test("security: install.sh refuses a version that isn't one, and only uses HTTPS for GitHub", { skip }, async () => {
  const { status, stderr } = await run({ env: { DAYONEKIT_VERSION: "../../evil" } });
  assert.equal(status, 1);
  assert.match(stderr, /isn't a version number/);
  const insecure = tempDir("kit-bin-");
  writeFileSync(path.join(insecure, "curl"), '#!/bin/sh\necho "$*" >> "$HOME/curl.log"\nexit 1\n', { mode: 0o755 });
  const flags = async (mirror?: string) => {
    const { home } = await run({ env: { PATH: `${insecure}:${process.env.PATH}`, DAYONEKIT_VERSION: "9.9.9", DAYONEKIT_DOWNLOAD_URL: mirror } });
    return readFileSync(path.join(home, "curl.log"), "utf8");
  };
  for (const mirror of [undefined, "https://mirror.example"]) assert.match(await flags(mirror), /--proto =https --proto-redir =https/, String(mirror));
  assert.doesNotMatch(await flags("http://127.0.0.1:1"), /--proto/);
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
