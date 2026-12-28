// src/lib/markdownFiles.ts
//
// Turn command-line arguments into Markdown files, in the order given.

import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import type { MarkdownFile } from "../types.ts";
import { AppError } from "./errors.ts";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_SIZE = 20 * 1024 * 1024;
const MAX_FILES = 50;

/** PowerShell and cmd pass `*.md` through unexpanded, so expand it here. */
function expand(arg: string): string[] {
  if (!/[*?]/.test(arg) || existsSync(arg)) return [arg];
  const matches = globSync(arg).sort();
  if (matches.length === 0) throw new AppError("INVALID_FILE", `No files match ${arg}.`);
  return matches;
}

export function readMarkdownFiles(args: string[]): MarkdownFile[] {
  const paths = args.flatMap(expand);
  if (paths.length === 0) {
    throw new AppError("INVALID_USAGE", "At least one Markdown file is required.");
  }
  if (paths.length > MAX_FILES) {
    throw new AppError("INVALID_FILE", `At most ${MAX_FILES} files can be converted at once.`);
  }

  const files: MarkdownFile[] = [];
  const problems: string[] = [];
  let total = 0;

  // Report every bad file at once rather than one per run.
  for (const path of paths) {
    if (!/\.(md|markdown)$/i.test(path)) {
      problems.push(`${path}: not a Markdown file (.md or .markdown only)`);
      continue;
    }
    try {
      const { size } = statSync(path);
      if (size > MAX_FILE_SIZE) {
        problems.push(`${path}: exceeds the 5 MB per-file limit`);
        continue;
      }
      total += size;
      // TextDecoder drops a leading BOM, which would otherwise hide a first-line heading.
      files.push({ name: basename(path), content: new TextDecoder().decode(readFileSync(path)) });
    } catch {
      problems.push(`${path}: could not be read`);
    }
  }

  if (total > MAX_TOTAL_SIZE) problems.push("the files exceed the 20 MB total limit");
  if (problems.length > 0) throw new AppError("INVALID_FILE", problems.join("\n       "));
  return files;
}
