// src/lib/validators.ts
//
// Input validation. Pure and synchronous, and run before chromium launches, so
// a typo fails instantly.
//
// The governing rule: an ABSENT option falls back to its default; a PRESENT but
// invalid one is rejected. That is why checks test `=== undefined` rather than
// truthiness.

import { DEFAULTS, LIMITS } from "../config.ts";
import type { CaptureOptions, ImageFormat, RawCaptureOptions } from "../types.ts";
import { AppError, type ErrorCode } from "./errors.ts";

/**
 * Does this string already carry a URL scheme?
 *
 * `localhost:3000` looks like `scheme:opaque` to a naive regex but is really a
 * host and port, so a colon followed only by digits does not count.
 */
function hasScheme(raw: string): boolean {
  const match = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/s.exec(raw);
  if (!match) return false;
  return !/^\d+(?:[/?#].*)?$/s.test(match[2]);
}

/** Turn user input into an absolute http(s) URL. A bare host gets `https://`. */
export function normalizeUrl(raw: unknown): string {
  const input = typeof raw === "string" ? raw.trim() : "";
  if (input.length === 0) throw new AppError("MISSING_URL", "A url is required.");

  let parsed: URL;
  try {
    parsed = new URL(hasScheme(input) ? input : `https://${input}`);
  } catch {
    throw new AppError("INVALID_URL", `"${input}" does not look like a valid URL.`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError("INVALID_URL", "Only http and https URLs can be captured.");
  }
  return parsed.href;
}

/** Accept a decimal integer string within inclusive bounds. */
function validateInteger(
  value: unknown,
  name: string,
  fallback: number,
  min: number,
  max: number,
  code: ErrorCode,
): number {
  if (value === undefined) return fallback;

  const parsed = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!(parsed >= min && parsed <= max)) {
    throw new AppError(code, `${name} must be an integer between ${min} and ${max}.`);
  }
  return parsed;
}

export function validateFormat(value: unknown): ImageFormat {
  if (value === undefined) return DEFAULTS.format;
  if (value === "png") return "png";
  if (value === "jpeg" || value === "jpg") return "jpeg";
  throw new AppError("INVALID_FORMAT", "format must be one of: png, jpeg.");
}

export function parseCaptureOptions(raw: RawCaptureOptions): CaptureOptions {
  const url = normalizeUrl(raw.url);
  const width = validateInteger(
    raw.width,
    "width",
    DEFAULTS.width,
    LIMITS.minWidth,
    LIMITS.maxWidth,
    "INVALID_DIMENSIONS",
  );
  const height = validateInteger(
    raw.height,
    "height",
    DEFAULTS.height,
    LIMITS.minHeight,
    LIMITS.maxHeight,
    "INVALID_DIMENSIONS",
  );
  const format = validateFormat(raw.format);
  // Checked even for PNG, where a valid value is then ignored.
  const quality = validateInteger(
    raw.quality,
    "quality",
    DEFAULTS.quality,
    LIMITS.minQuality,
    LIMITS.maxQuality,
    "INVALID_QUALITY",
  );
  const timeoutMs = validateInteger(
    raw.timeoutMs,
    "timeout",
    DEFAULTS.timeoutMs,
    LIMITS.minTimeoutMs,
    LIMITS.maxTimeoutMs,
    "INVALID_TIMEOUT",
  );

  return {
    url,
    width,
    height,
    format,
    quality: format === "png" ? null : quality,
    fullPage: raw.fullPage ?? false,
    timeoutMs,
  };
}
