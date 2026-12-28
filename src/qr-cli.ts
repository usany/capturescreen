#!/usr/bin/env node
// src/qr-cli.ts
//
// `url-qr` entry point: turn a URL into a QR code, in the terminal or a file.

import { extname, join, resolve } from "node:path";
import QRCode from "qrcode";
import { runCommand } from "./lib/command.ts";
import { AppError } from "./lib/errors.ts";
import { isDirectoryTarget, save } from "./lib/output.ts";
import { normalizeUrl } from "./lib/validators.ts";

const DEFAULT_WIDTH = 400;

const HELP = `Usage: url-qr <url> [options]

Turn a URL into a QR code.

Options:
  -o, --output [path]   save as an image (.png or .svg) instead of printing
                        (default: <url>.png, e.g. example.com.png)
                        A name without an extension is saved as .png
  -s, --small           print a more compact terminal QR code
  -w, --width <px>      image width for PNG output (default ${DEFAULT_WIDTH})
  -h, --help            show this help

Exit codes: 0 success, 1 saving failed, 2 invalid usage

Examples:
  url-qr example.com
  url-qr example.com -o
  url-qr example.com -o qr.svg
`;

interface Options {
  url?: string;
  /** Path to save to; "" means derive it from the URL, absent means print. */
  output?: string;
  small: boolean;
  width: number;
  help: boolean;
}

/** Hand-written because `parseArgs` cannot express --output's optional value. */
function parseCommandLine(argv: string[]): Options {
  const opts: Options = { small: false, width: DEFAULT_WIDTH, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "-h":
      case "--help":
        opts.help = true;
        break;
      case "-o":
      case "--output": {
        // Don't swallow a following option or URL.
        const next = argv[i + 1];
        if (next === undefined || next.startsWith("-") || next.includes("://")) {
          opts.output = "";
        } else {
          opts.output = next;
          i++;
        }
        break;
      }
      case "-s":
      case "--small":
        opts.small = true;
        break;
      case "-w":
      case "--width":
        opts.width = Number(argv[++i]);
        if (!Number.isInteger(opts.width) || opts.width <= 0) {
          throw new AppError("INVALID_DIMENSIONS", "--width must be a positive integer.");
        }
        break;
      default:
        if (arg.startsWith("-")) throw new AppError("INVALID_USAGE", `Unknown option: ${arg}`);
        if (opts.url !== undefined) {
          throw new AppError("INVALID_USAGE", "Only one url can be given.");
        }
        opts.url = arg;
    }
  }
  return opts;
}

function defaultFileName(url: string): string {
  // Drop the scheme and replace anything that isn't safe in a file name.
  const name = url
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9.-]+/gi, "_")
    .slice(0, 200)
    .replace(/^[_.-]+|[_.-]+$/g, "");
  return `${name || "qr"}.png`;
}

function resolveOutputPath(output: string, url: string): string {
  if (output === "") return resolve(defaultFileName(url));
  if (isDirectoryTarget(output)) return resolve(join(output, defaultFileName(url)));
  return resolve(extname(output) ? output : `${output}.png`);
}

async function render(path: string, url: string, width: number): Promise<Buffer> {
  switch (extname(path).toLowerCase()) {
    case ".svg":
      return Buffer.from(await QRCode.toString(url, { type: "svg", margin: 2 }));
    case ".png":
      return QRCode.toBuffer(url, { type: "png", width, margin: 2 });
    default:
      throw new AppError("INVALID_FORMAT", "--output must end with .png or .svg.");
  }
}

async function run(argv: string[]): Promise<void> {
  const opts = parseCommandLine(argv);
  if (opts.help) {
    process.stdout.write(HELP);
    return;
  }

  const url = normalizeUrl(opts.url);

  if (opts.output === undefined) {
    process.stdout.write(await QRCode.toString(url, { type: "terminal", small: opts.small }));
    console.log(url);
    return;
  }

  const path = resolveOutputPath(opts.output, url);
  await save(path, await render(path, url, opts.width));
  console.log(path);
}

await runCommand("url-qr", run);
