// src/convert.ts
//
// Print Markdown files to a single PDF with chromium.

import { DEFAULTS } from "./config.ts";
import { launch } from "./lib/browser.ts";
import { AppError, toAppError } from "./lib/errors.ts";
import { buildPrintDocument } from "./lib/printDocument.ts";
import type { MarkdownFile } from "./types.ts";

export async function convert(files: MarkdownFile[], fileNames: boolean): Promise<Buffer> {
  const html = buildPrintDocument(files, fileNames);
  const browser = await launch();

  try {
    // The HTML is already sanitized; disabling scripts is a second layer.
    const page = await browser.newPage({ javaScriptEnabled: false });
    page.setDefaultTimeout(DEFAULTS.timeoutMs);
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({ preferCSSPageSize: true, printBackground: true });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new AppError("CAPTURE_TIMEOUT", "Images in the document took too long to load.", {
        cause: err,
      });
    }
    throw toAppError(err);
  } finally {
    await browser.close().catch(() => {});
  }
}
