// src/lib/browser.ts

import { createRequire } from "node:module";
import { type Browser, chromium } from "playwright";
import { AppError } from "./errors.ts";

export async function launch(): Promise<Browser> {
  try {
    return await chromium.launch();
  } catch (err) {
    if (err instanceof Error && err.message.includes("Executable doesn't exist")) {
      // The browser build must match the installed playwright version exactly.
      const { version } = createRequire(import.meta.url)("playwright/package.json");
      throw new AppError(
        "BROWSER_UNAVAILABLE",
        `Chromium is not installed. Run: npx playwright@${version} install chromium`,
        { cause: err },
      );
    }
    throw new AppError("BROWSER_UNAVAILABLE", "Chromium could not be started.", { cause: err });
  }
}
