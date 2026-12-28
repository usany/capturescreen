// src/start.ts
//
// `npm start` entry point: runs `convertscreen` when given --convert, `url-qr`
// when given --qr, otherwise `capturescreen`. Every other argument is passed
// through unchanged.

const args = process.argv.slice(2);
const convert = args.includes("--convert");
const qr = args.includes("--qr");

if (convert && qr) {
  console.error("error: --convert and --qr cannot be combined.");
  process.exitCode = 2;
} else {
  const rest = args.filter((arg) => arg !== "--convert" && arg !== "--qr");
  process.argv.splice(2, args.length, ...rest);

  if (convert) await import("./convert-cli.ts");
  else if (qr) await import("./qr-cli.ts");
  else await import("./cli.ts");
}

export {};
