// src/types.ts

export type ImageFormat = "png" | "jpeg";

export interface MarkdownFile {
  /** Base name, e.g. `notes.md`. */
  name: string;
  content: string;
}

/** Options as typed by the user: untrusted until `validators.ts` has seen them. */
export interface RawCaptureOptions {
  url?: unknown;
  width?: unknown;
  height?: unknown;
  format?: unknown;
  quality?: unknown;
  fullPage?: boolean;
  timeoutMs?: unknown;
}

/** Fully validated options: every field is present and within `LIMITS`. */
export interface CaptureOptions {
  /** Absolute URL to navigate to, e.g. `https://example.com/`. */
  url: string;
  width: number;
  height: number;
  format: ImageFormat;
  /** Always null for PNG, even when the user supplied a value. */
  quality: number | null;
  fullPage: boolean;
  timeoutMs: number;
}
