// tests/qr.test.ts
//
// Runs the built `url-qr` as a child process in a temporary directory.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/qr-cli.js", import.meta.url));

let dir: string;

before(() => {
  dir = mkdtempSync(join(tmpdir(), "url-qr-"));
});

after(() => rmSync(dir, { recursive: true, force: true }));

function cli(...args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8" });
}

/** Reads the width from the PNG header. */
function pngWidth(name: string): number {
  const png = readFileSync(join(dir, name));
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  return png.readUInt32BE(16);
}

test("prints to the terminal by default, assuming https", () => {
  const full = cli("example.com");
  const small = cli("example.com", "-s");
  assert.equal(full.status, 0, full.stderr);
  assert.ok(full.stdout.endsWith("https://example.com/\n"));
  assert.ok(small.stdout.split("\n").length < full.stdout.split("\n").length);
});

test("-o without a value names the PNG after the url", () => {
  for (const args of [["example.com", "-o"], ["-o", "https://example.com"]]) {
    const { status, stderr } = cli(...args);
    assert.equal(status, 0, stderr);
    assert.equal(pngWidth("example.com.png"), 400);
    rmSync(join(dir, "example.com.png"));
  }
});

test("writes the requested file, format and width", () => {
  assert.equal(cli("example.com", "-o", "new/qr", "-w", "800").status, 0);
  assert.equal(pngWidth("new/qr.png"), 800);
  assert.equal(cli("example.com", "-o", "qr.svg").status, 0);
  assert.match(readFileSync(join(dir, "qr.svg"), "utf8"), /<svg/);
});

test("rejects invalid usage with exit code 2", () => {
  for (const args of [
    [],
    ["ftp://example.com"],
    ["a.com", "b.com"],
    ["example.com", "--nope"],
    ["example.com", "-w", "0"],
    ["example.com", "-o", "qr.gif"],
  ]) {
    const { status, stderr } = cli(...args);
    assert.equal(status, 2, args.join(" "));
    assert.match(stderr, /^error: /);
  }
});
