// tests/convert.test.ts
//
// Runs the built `convertscreen` as a child process on Markdown files in a
// temporary directory.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildPrintDocument } from "../src/lib/printDocument.ts";

const CLI = fileURLToPath(new URL("../dist/convert-cli.js", import.meta.url));

let dir: string;

before(() => {
  dir = mkdtempSync(join(tmpdir(), "convertscreen-"));
  mkdirSync(join(dir, "docs"));
  writeFileSync(join(dir, "docs/a.md"), "# Alpha\n\n- one\n- two\n");
  writeFileSync(join(dir, "docs/b.markdown"), "# 목표\n\n스크린샷\n");
  writeFileSync(join(dir, "docs/c.md"), "# Gamma\n");
  writeFileSync(join(dir, "notes.txt"), "plain text");
  writeFileSync(join(dir, "huge.md"), "x".repeat(5 * 1024 * 1024 + 1));
});

after(() => rmSync(dir, { recursive: true, force: true }));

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

/** Chromium leaves the page tree's `/Count` uncompressed. */
function pageCount(pdf: Buffer): number {
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  return Number(/\/Count\s+(\d+)/.exec(pdf.toString("latin1"))?.[1]);
}

test("writes converted.pdf by default", async () => {
  const { code, stdout, stderr } = await cli("docs/a.md");
  assert.equal(code, 0, stderr);
  assert.ok(stdout.toString().trim().endsWith("converted.pdf"));
  assert.equal(pageCount(readFileSync(join(dir, "converted.pdf"))), 1);
});

test("keeps the given order, one page per short file, with --json", async () => {
  const { code, stdout, stderr } = await cli(
    "docs/c.md", "docs/a.md", "docs/b.markdown", "-o", "new/dir/book.pdf", "--json",
  );
  assert.equal(code, 0, stderr);
  const result = JSON.parse(stdout.toString());
  assert.deepEqual(result.files, ["c.md", "a.md", "b.markdown"]);
  const pdf = readFileSync(join(dir, "new/dir/book.pdf"));
  assert.equal(pdf.length, result.bytes);
  assert.equal(pageCount(pdf), 3);
});

test("expands globs in name order, into a directory", async () => {
  const { code, stdout } = await cli("docs/*.md", "-o", "out/", "--json");
  assert.equal(code, 0);
  assert.deepEqual(JSON.parse(stdout.toString()).files, ["a.md", "c.md"]);
  assert.ok(existsSync(join(dir, "out/converted.pdf")));
});

test("-o - writes only PDF bytes to stdout", async () => {
  const { code, stdout } = await cli("docs/a.md", "docs/c.md", "-o", "-");
  assert.equal(code, 0);
  assert.equal(pageCount(stdout), 2);
});

test("the print document is sanitized; file names are escaped and optional", () => {
  const files = [{
    name: "<b>&.md",
    content: "# Hi\n\n<script>x()</script>\n\n<img src=x onerror=\"x()\">\n\n[go](javascript:x())",
  }];
  const html = buildPrintDocument(files, true);
  assert.match(html, /<h1 class="file-name">&lt;b&gt;&amp;\.md<\/h1><h1>Hi<\/h1>/);
  assert.doesNotMatch(html, /<script|onerror|javascript:/);
  assert.doesNotMatch(buildPrintDocument(files, false), /<h1 class="file-name">/);
});

for (
  const [name, args, message] of [
    ["no files", [], /At least one Markdown file/],
    ["every bad file is listed", ["notes.txt", "gone.md", "huge.md"],
      /notes\.txt: not a Markdown[^]*gone\.md: could not be read[^]*huge\.md: exceeds the 5 MB/],
    ["glob without matches", ["none/*.md"], /No files match/],
    ["too many files", Array(51).fill("docs/a.md"), /At most 50/],
    ["output that is not a pdf", ["docs/a.md", "-o", "docs/c.md"], /must be a \.pdf/],
    ["unknown option", ["docs/a.md", "--nope"], /nope/],
    ["--json with stdout", ["docs/a.md", "-o", "-", "--json"], /cannot be combined/],
  ] as Array<[string, string[], RegExp]>
) {
  test(`usage error: ${name}`, async () => {
    const { code, stdout, stderr } = await cli(...args);
    assert.match(args.includes("--json") ? stdout.toString() : stderr, message);
    assert.equal(code, 2);
  });
}

test("--help and --version exit 0", async () => {
  const [help, version] = await Promise.all([cli("--help"), cli("--version")]);
  assert.equal(help.code, 0);
  assert.match(help.stdout.toString(), /Usage: convertscreen/);
  assert.match(version.stdout.toString(), /^\d+\.\d+\.\d+\s*$/);
});
