#!/usr/bin/env node
// src/convert-cli.ts
//
// `convertscreen` entry point: read Markdown files, write one PDF.

import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { convert } from "./convert.ts";
import { packageVersion, runCommand } from "./lib/command.ts";
import { AppError } from "./lib/errors.ts";
import { readMarkdownFiles } from "./lib/markdownFiles.ts";
import { isDirectoryTarget, save } from "./lib/output.ts";

const DEFAULT_NAME = "converted.pdf";

const HELP = `Usage: convertscreen <file.md>... [options]

Convert Markdown files into a single A4 PDF. Files appear in the order given,
each starting on a new page. Quoted globs such as "docs/*.md" are expanded in
name order.

Options:
  -o, --output <path>   .pdf file or directory to write to, or - for stdout
                        (default: ${DEFAULT_NAME} in the current directory)
      --no-file-names   do not print each file's name above its content
      --json            print the result, or the error, as JSON
  -h, --help            show this help
  -v, --version         show the version

Images must be http(s) or data URLs; local image files are not embedded.

Exit codes: 0 success, 1 conversion failed, 2 invalid usage

Examples:
  convertscreen notes.md
  convertscreen intro.md usage.md -o book.pdf
`;

function parseCommandLine(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        output: { type: "string", short: "o" },
        "no-file-names": { type: "boolean" },
        json: { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (err) {
    throw new AppError("INVALID_USAGE", (err as Error).message, { cause: err });
  }
}

function resolveOutputPath(output: string): string {
  if (isDirectoryTarget(output)) return resolve(join(output, DEFAULT_NAME));
  // Also keeps a mistyped `-o notes.md` from overwriting a source file.
  if (!/\.pdf$/i.test(output)) {
    throw new AppError("INVALID_USAGE", "--output must be a .pdf file, a directory, or -.");
  }
  return resolve(output);
}

async function run(argv: string[]): Promise<void> {
  const { values, positionals } = parseCommandLine(argv);

  if (values.help) {
    process.stdout.write(HELP);
    return;
  }
  if (values.version) {
    console.log(packageVersion());
    return;
  }
  const toStdout = values.output === "-";
  if (toStdout && values.json) {
    throw new AppError("INVALID_USAGE", "--json cannot be combined with --output -.");
  }

  const path = toStdout ? null : resolveOutputPath(values.output ?? DEFAULT_NAME);
  const files = readMarkdownFiles(positionals);
  const pdf = await convert(files, !values["no-file-names"]);

  if (path === null) {
    process.stdout.write(pdf);
    return;
  }
  await save(path, pdf);

  if (values.json) {
    const names = files.map((file) => file.name);
    console.log(JSON.stringify({ ok: true, path, files: names, bytes: pdf.length }));
  } else {
    console.log(path);
  }
}

await runCommand("convertscreen", run);
