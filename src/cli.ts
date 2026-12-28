#!/usr/bin/env node
// src/cli.ts
//
// Entry point: parse argv, capture, write the image.
//
// stdout carries only the result (path, JSON, or image bytes) so the command
// composes in scripts; errors go to stderr.

import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { capture } from "./capture.ts";
import { DEFAULTS, LIMITS } from "./config.ts";
import { AppError, toAppError } from "./lib/errors.ts";
import { buildFilename } from "./lib/filename.ts";
import { parseCaptureOptions, validateFormat } from "./lib/validators.ts";
import type { CaptureOptions, ImageFormat } from "./types.ts";

const HELP = `Usage: capturescreen <url> [options]

Capture a screenshot of a web page.

Options:
  -W, --width <px>      viewport width, ${LIMITS.minWidth}-${LIMITS.maxWidth} (default ${DEFAULTS.width})
  -H, --height <px>     viewport height, ${LIMITS.minHeight}-${LIMITS.maxHeight} (default ${DEFAULTS.height})
  -f, --format <type>   png or jpeg (default: from the --output extension, else ${DEFAULTS.format})
  -q, --quality <n>     jpeg quality, ${LIMITS.minQuality}-${LIMITS.maxQuality} (default ${DEFAULTS.quality})
      --full-page       capture the whole scrollable page
  -t, --timeout <ms>    page load timeout, ${LIMITS.minTimeoutMs}-${LIMITS.maxTimeoutMs} (default ${DEFAULTS.timeoutMs})
  -o, --output <path>   file or directory to write to, or - for stdout
                        (default: a generated name in the current directory)
      --json            print the result, or the error, as JSON
  -h, --help            show this help
  -v, --version         show the version

Exit codes: 0 success, 1 capture failed, 2 invalid usage

Examples:
  capturescreen example.com
  capturescreen example.com -W 1920 -H 1080 -o shot.jpg
  capturescreen localhost:3000 --full-page -o shots/
`;

function parseCommandLine(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        width: { type: "string", short: "W" },
        height: { type: "string", short: "H" },
        format: { type: "string", short: "f" },
        quality: { type: "string", short: "q" },
        "full-page": { type: "boolean" },
        timeout: { type: "string", short: "t" },
        output: { type: "string", short: "o" },
        json: { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (err) {
    throw new AppError("INVALID_USAGE", (err as Error).message, { cause: err });
  }
}

function isDirectoryTarget(output: string): boolean {
  return /[\\/]$/.test(output) || (existsSync(output) && statSync(output).isDirectory());
}

/** The format a file name promises, or undefined when it promises nothing. */
function formatFromPath(output: string | undefined): ImageFormat | undefined {
  if (output === undefined || isDirectoryTarget(output)) return undefined;
  const ext = extname(output).slice(1).toLowerCase();
  return ext === "png" || ext === "jpg" || ext === "jpeg" ? validateFormat(ext) : undefined;
}

function resolveOutputPath(output: string | undefined, opts: CaptureOptions): string {
  if (output !== undefined && !isDirectoryTarget(output)) return resolve(output);
  const name = buildFilename(opts.url, opts.width, opts.height, opts.format, new Date());
  return resolve(join(output ?? ".", name));
}

async function save(path: string, image: Buffer): Promise<void> {
  try {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, image);
  } catch (err) {
    throw new AppError("OUTPUT_FAILED", `Could not write ${path}: ${(err as Error).message}`, {
      cause: err,
    });
  }
}

async function run(argv: string[]): Promise<void> {
  const { values, positionals } = parseCommandLine(argv);

  if (values.help) {
    process.stdout.write(HELP);
    return;
  }
  if (values.version) {
    const pkg = readFileSync(new URL("../package.json", import.meta.url), "utf8");
    console.log(JSON.parse(pkg).version);
    return;
  }
  if (positionals.length > 1) {
    throw new AppError("INVALID_USAGE", "Only one url can be captured at a time.");
  }
  if (values.output === "") {
    throw new AppError("INVALID_USAGE", "--output must not be empty.");
  }
  const toStdout = values.output === "-";
  if (toStdout && values.json) {
    throw new AppError("INVALID_USAGE", "--json cannot be combined with --output -.");
  }

  const promised = formatFromPath(values.output);
  const opts = parseCaptureOptions({
    url: positionals[0],
    width: values.width,
    height: values.height,
    format: values.format ?? promised,
    quality: values.quality,
    fullPage: values["full-page"],
    timeoutMs: values.timeout,
  });
  if (promised && promised !== opts.format) {
    throw new AppError(
      "INVALID_FORMAT",
      `--format ${opts.format} does not match the extension of ${values.output}.`,
    );
  }

  const started = Date.now();
  const image = await capture(opts);

  if (toStdout) {
    process.stdout.write(image);
    return;
  }

  const path = resolveOutputPath(values.output, opts);
  await save(path, image);

  if (values.json) {
    const { timeoutMs: _, ...used } = opts;
    const durationMs = Date.now() - started;
    console.log(JSON.stringify({ ok: true, path, ...used, bytes: image.length, durationMs }));
  } else {
    console.log(path);
  }
}

const argv = process.argv.slice(2);
try {
  await run(argv);
} catch (err) {
  const { code, message, exitCode } = toAppError(err);
  if (argv.includes("--json")) {
    console.log(JSON.stringify({ ok: false, error: { code, message } }));
  } else {
    console.error(`error: ${message}`);
    if (exitCode === 2) console.error("Run capturescreen --help for usage.");
  }
  // Not process.exit(): that can truncate output still queued on a pipe.
  process.exitCode = exitCode;
}
