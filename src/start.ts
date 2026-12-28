// src/start.ts
//
// `npm start` entry point: runs `convertscreen` when given --convert, otherwise
// `capturescreen`. Every other argument is passed through unchanged.

const flag = process.argv.indexOf("--convert", 2);

if (flag === -1) {
  await import("./cli.ts");
} else {
  process.argv.splice(flag, 1);
  await import("./convert-cli.ts");
}

export {};
