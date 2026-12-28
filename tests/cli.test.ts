// tests/cli.test.ts
//
// Runs the built CLI as a child process against a local fixture server, and
// checks real pixel dimensions decoded from the image header.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { detectFormat, getImageSize } from "./helpers/image.ts";

const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

let server: Server;
let origin: string;
let dir: string;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), "capturescreen-"));
  server = createServer((req, res) => {
    if (req.url === "/slow") return; // never answers
    res.statusCode = req.url === "/missing" ? 404 : 200;
    res.setHeader("content-type", "text/html");
    const height = req.url === "/tall" ? "3000px" : "100vh";
    res.end(`<!doctype html><body style="margin:0"><div style="height:${height}">hi</div>`);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

function cli(...args: string[]) {
  return new Promise<{ code: number | null; stdout: Buffer; stderr: string }>((done, fail) => {
    const child = spawn(process.execPath, [CLI, ...args], { cwd: dir });
    const out: Buffer[] = [];
    let stderr = "";
    child.stdout.on("data", (chunk) => out.push(chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", fail);
    child.on("close", (code) => done({ code, stdout: Buffer.concat(out), stderr }));
  });
}

test("captures a png at the requested viewport", async () => {
  const { code, stdout, stderr } = await cli(`http://${origin}`, "-W", "800", "-H", "600", "-o", "a.png");
  assert.equal(code, 0, stderr);
  assert.ok(stdout.toString().trim().endsWith("a.png"));
  const image = readFileSync(join(dir, "a.png"));
  assert.equal(detectFormat(image), "png");
  assert.deepEqual(getImageSize(image), { width: 800, height: 600 });
});

test("infers jpeg from the output extension and creates parent directories", async () => {
  const { code, stderr } = await cli(`http://${origin}`, "-q", "50", "-o", "new/dir/b.jpg");
  assert.equal(code, 0, stderr);
  const image = readFileSync(join(dir, "new/dir/b.jpg"));
  assert.equal(detectFormat(image), "jpeg");
  assert.deepEqual(getImageSize(image), { width: 1280, height: 720 });
});

test("--full-page captures the whole page, into a directory, with --json", async () => {
  const { code, stdout } = await cli(`http://${origin}/tall`, "--full-page", "-o", "shots/", "--json");
  assert.equal(code, 0);
  const result = JSON.parse(stdout.toString());
  assert.equal(result.ok, true);
  assert.equal(readdirSync(join(dir, "shots")).length, 1);
  const image = readFileSync(result.path);
  assert.equal(image.length, result.bytes);
  assert.deepEqual(getImageSize(image), { width: 1280, height: 3000 });
});

test("-o - writes only image bytes to stdout", async () => {
  const { code, stdout } = await cli(`http://${origin}`, "-o", "-");
  assert.equal(code, 0);
  assert.deepEqual(getImageSize(stdout), { width: 1280, height: 720 });
});

test("an HTTP 404 page is still captured", async () => {
  assert.equal((await cli(`http://${origin}/missing`, "-o", "404.png")).code, 0);
});

test("a page that never responds times out with exit 1", async () => {
  const { code, stderr } = await cli(`http://${origin}/slow`, "-t", "1000", "-o", "slow.png");
  assert.equal(code, 1);
  assert.match(stderr, /too long/);
  assert.equal(existsSync(join(dir, "slow.png")), false);
});

test("a refused connection exits 1 with a readable JSON error", async () => {
  // Bind then release a port so nothing is listening on it.
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, "127.0.0.1", done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));

  const { code, stdout } = await cli(`http://127.0.0.1:${port}`, "--json");
  assert.equal(code, 1);
  assert.deepEqual(JSON.parse(stdout.toString()), {
    ok: false,
    error: { code: "NAVIGATION_FAILED", message: "The site refused the connection." },
  });
});

for (
  const [name, args, message] of [
    ["no url", [], /url is required/],
    ["non-http url", ["ftp://example.com"], /Only http and https/],
    ["width below the minimum", ["example.com", "-W", "199"], /width must be/],
    ["non-integer height", ["example.com", "-H", "7.5"], /height must be/],
    ["unknown format", ["example.com", "-f", "gif"], /format must be/],
    ["quality out of range", ["example.com", "-q", "101"], /quality must be/],
    ["timeout out of range", ["example.com", "-t", "1"], /timeout must be/],
    ["unknown option", ["example.com", "--nope"], /nope/],
    ["two urls", ["a.com", "b.com"], /one url/],
    ["format contradicting the extension", ["example.com", "-f", "jpeg", "-o", "x.png"], /match/],
    ["--json with stdout", ["example.com", "-o", "-", "--json"], /cannot be combined/],
  ] as Array<[string, string[], RegExp]>
) {
  test(`usage error: ${name}`, async () => {
    const { code, stdout, stderr } = await cli(...args);
    if (args.includes("--json")) assert.match(stdout.toString(), message);
    else assert.match(stderr, message);
    assert.equal(code, 2);
  });
}

test("--help and --version exit 0", async () => {
  const help = await cli("--help");
  assert.equal(help.code, 0);
  assert.match(help.stdout.toString(), /Usage: capturescreen/);
  const version = await cli("--version");
  assert.match(version.stdout.toString(), /^\d+\.\d+\.\d+\s*$/);
});
