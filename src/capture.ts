// src/capture.ts
//
// Launch chromium, take one screenshot, close chromium.

import { SETTLE } from "./config.ts";
import { launch } from "./lib/browser.ts";
import { AppError, toAppError } from "./lib/errors.ts";
import type { CaptureOptions } from "./types.ts";

/** Readable equivalents for the chromium network errors users actually hit. */
const NAVIGATION_MESSAGES: Array<[RegExp, string]> = [
  [/ERR_NAME_NOT_RESOLVED|ERR_NAME_RESOLUTION_FAILED/, "That domain could not be found."],
  [/ERR_CONNECTION_REFUSED/, "The site refused the connection."],
  [/ERR_CONNECTION_TIMED_OUT|ERR_TIMED_OUT/, "The site took too long to respond."],
  [/ERR_CONNECTION_RESET|ERR_CONNECTION_CLOSED/, "The connection to the site was reset."],
  [/ERR_SSL|ERR_CERT/, "The site has an invalid HTTPS certificate."],
  [/ERR_ADDRESS_UNREACHABLE|ERR_NETWORK/, "The site could not be reached."],
  [/ERR_ABORTED/, "The page stopped loading before it could be captured."],
  [/ERR_TOO_MANY_REDIRECTS/, "The site redirected too many times."],
  [/net::ERR_/, "The page could not be loaded."],
];

/** HTTP 4xx/5xx is not an error: a 404 page is a legitimate thing to capture. */
function toCaptureError(err: unknown): AppError {
  if (err instanceof Error && err.name === "TimeoutError") {
    return new AppError("CAPTURE_TIMEOUT", "The page took too long to load.", { cause: err });
  }
  const raw = err instanceof Error ? err.message : String(err);
  const friendly = NAVIGATION_MESSAGES.find(([pattern]) => pattern.test(raw))?.[1];
  return friendly ? new AppError("NAVIGATION_FAILED", friendly, { cause: err }) : toAppError(err);
}

export async function capture(opts: CaptureOptions): Promise<Buffer> {
  const browser = await launch();

  try {
    const started = Date.now();
    const page = await browser.newPage({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1,
      ignoreHTTPSErrors: true,
    });
    page.setDefaultTimeout(opts.timeoutMs);

    await page.goto(opts.url, { waitUntil: "load" });

    // Best effort only: a page that never goes idle is still capturable.
    const remaining = opts.timeoutMs - (Date.now() - started);
    if (remaining > 0) {
      await page
        .waitForLoadState("networkidle", { timeout: Math.min(SETTLE.networkIdleMs, remaining) })
        .catch(() => {});
    }

    // Lets late webfonts and entry animations settle before the shutter.
    await page.waitForTimeout(SETTLE.postLoadMs);

    return await page.screenshot({
      type: opts.format,
      fullPage: opts.fullPage,
      // Playwright rejects `quality` outright for PNG.
      ...(opts.quality !== null ? { quality: opts.quality } : {}),
    });
  } catch (err) {
    throw toCaptureError(err);
  } finally {
    await browser.close().catch(() => {});
  }
}
