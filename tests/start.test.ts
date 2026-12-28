// tests/start.test.ts
//
// Checks which command `npm start` hands its arguments to.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const START = fileURLToPath(new URL("../src/start.ts", import.meta.url));

function start(...args: string[]) {
  return spawnSync(process.execPath, [START, ...args], { encoding: "utf8" });
}

test("runs capturescreen by default", () => {
  const { status, stdout } = start("--help");
  assert.equal(status, 0);
  assert.match(stdout, /Usage: capturescreen/);
});

test("--convert runs convertscreen, wherever it appears", () => {
  for (const args of [["--convert", "--help"], ["--help", "--convert"]]) {
    const { status, stdout } = start(...args);
    assert.equal(status, 0);
    assert.match(stdout, /Usage: convertscreen/);
  }
});

test("--convert passes the other options through", () => {
  const { status, stdout } = start("--convert", "gone.md", "--no-file-names", "--json");
  assert.equal(status, 2);
  assert.match(JSON.parse(stdout).error.message, /gone\.md: could not be read/);
});

test("--qr runs url-qr, wherever it appears", () => {
  for (const args of [["--qr", "--help"], ["--help", "--qr"]]) {
    const { status, stdout } = start(...args);
    assert.equal(status, 0);
    assert.match(stdout, /Usage: url-qr/);
  }
});

test("--convert and --qr cannot be combined", () => {
  const { status, stderr } = start("--convert", "--qr");
  assert.equal(status, 2);
  assert.match(stderr, /cannot be combined/);
});
