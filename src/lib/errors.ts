// src/lib/errors.ts
//
// Every deliberate failure is an `AppError`; `command.ts` is the only place
// that prints one and picks the exit code.

export type ErrorCode =
  | "INVALID_USAGE"
  | "MISSING_URL"
  | "INVALID_URL"
  | "INVALID_DIMENSIONS"
  | "INVALID_FORMAT"
  | "INVALID_QUALITY"
  | "INVALID_TIMEOUT"
  | "INVALID_FILE"
  | "NAVIGATION_FAILED"
  | "BROWSER_UNAVAILABLE"
  | "CAPTURE_TIMEOUT"
  | "OUTPUT_FAILED"
  | "INTERNAL_ERROR";

/** Failures that happen after the arguments were accepted. */
const RUNTIME_CODES: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "NAVIGATION_FAILED",
  "BROWSER_UNAVAILABLE",
  "CAPTURE_TIMEOUT",
  "OUTPUT_FAILED",
  "INTERNAL_ERROR",
]);

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AppError";
    this.code = code;
  }

  /** 1 = the capture or conversion failed, 2 = the command line was wrong. */
  get exitCode(): 1 | 2 {
    return RUNTIME_CODES.has(this.code) ? 1 : 2;
  }
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const message = err instanceof Error ? err.message : String(err);
  return new AppError("INTERNAL_ERROR", message, { cause: err });
}
