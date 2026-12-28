// src/lib/output.ts

import { existsSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { AppError } from "./errors.ts";

export function isDirectoryTarget(output: string): boolean {
  return /[\\/]$/.test(output) || (existsSync(output) && statSync(output).isDirectory());
}

export async function save(path: string, data: Buffer): Promise<void> {
  try {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  } catch (err) {
    throw new AppError("OUTPUT_FAILED", `Could not write ${path}: ${(err as Error).message}`, {
      cause: err,
    });
  }
}
