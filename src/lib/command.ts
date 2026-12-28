// src/lib/command.ts
//
// What every command shares: error reporting, exit codes, and the version.

import { readFileSync } from "node:fs";
import { toAppError } from "./errors.ts";

export function packageVersion(): string {
  const pkg = readFileSync(new URL("../../package.json", import.meta.url), "utf8");
  return JSON.parse(pkg).version;
}

export async function runCommand(
  name: string,
  run: (argv: string[]) => Promise<void>,
): Promise<void> {
  const argv = process.argv.slice(2);
  try {
    await run(argv);
  } catch (err) {
    const { code, message, exitCode } = toAppError(err);
    if (argv.includes("--json")) {
      console.log(JSON.stringify({ ok: false, error: { code, message } }));
    } else {
      console.error(`error: ${message}`);
      if (exitCode === 2) console.error(`Run ${name} --help for usage.`);
    }
    // Not process.exit(): that can truncate output still queued on a pipe.
    process.exitCode = exitCode;
  }
}
