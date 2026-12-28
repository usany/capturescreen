// src/config.ts
//
// Every tunable value in one place. The --help text is generated from these.

/** Applied when an option is absent. */
export const DEFAULTS = {
  width: 1280,
  height: 720,
  format: "png",
  quality: 90,
  timeoutMs: 30_000,
} as const;

/** Validation bounds. Min and max are both INCLUSIVE. */
export const LIMITS = {
  minWidth: 200,
  maxWidth: 5000,
  minHeight: 200,
  maxHeight: 20_000,
  minQuality: 1,
  maxQuality: 100,
  minTimeoutMs: 1_000,
  maxTimeoutMs: 60_000,
} as const;

/** How long to let the network go quiet before capturing, at most. */
export const SETTLE = {
  networkIdleMs: 2_000,
  postLoadMs: 150,
} as const;
