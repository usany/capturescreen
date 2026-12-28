#!/usr/bin/env node

import { extname } from 'node:path';
import QRCode from 'qrcode';

interface Options {
  url: string | null;
  /** File to save to; '' means derive the name from the URL, null means print to the terminal. */
  output: string | null;
  small: boolean;
  width: number;
}

const USAGE = `Usage: url-qr <url> [options]

Turn a URL into a QR code.

Options:
  -o, --output [file]   Save the QR code as an image (.png or .svg)
                        Default file: <url>.png, e.g. example.com.png
                        A name without an extension is saved as .png
  -s, --small           Print a more compact terminal QR code
  -w, --width <px>      Image width in pixels for PNG output (default: 400)
  -h, --help            Show this help

Examples:
  url-qr https://example.com
  url-qr https://example.com -o
  url-qr https://example.com -o qr.png
  url-qr https://example.com -o qr.svg
`;

function fail(message: string): never {
  process.stderr.write(`url-qr: ${message}\n`);
  process.exit(1);
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { url: null, output: null, small: false, width: 400 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    switch (arg) {
      case '-h':
      case '--help':
        process.stdout.write(USAGE);
        process.exit(0);
      case '-o':
      case '--output': {
        // The file name is optional: don't swallow a following option or URL.
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-') || next.includes('://')) {
          opts.output = '';
        } else {
          opts.output = next;
          i++;
        }
        break;
      }
      case '-s':
      case '--small':
        opts.small = true;
        break;
      case '-w':
      case '--width':
        opts.width = Number(argv[++i]);
        if (!Number.isInteger(opts.width) || opts.width <= 0) fail('--width must be a positive integer');
        break;
      default:
        if (arg.startsWith('-')) fail(`unknown option: ${arg}\n\n${USAGE}`);
        if (opts.url !== null) fail('only one URL can be given');
        opts.url = arg;
    }
  }
  return opts;
}

function normalizeUrl(raw: string): string {
  // Accept bare hosts like "example.com" by assuming https.
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    fail(`not a valid URL: ${raw}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    fail(`unsupported protocol: ${parsed.protocol}`);
  }
  return parsed.href;
}

function defaultFileName(url: string): string {
  // Drop the scheme and replace anything that isn't safe in a file name.
  const name = url
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9.-]+/gi, '_')
    .slice(0, 200)
    .replace(/^[_.-]+|[_.-]+$/g, '');
  return `${name || 'qr'}.png`;
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.url) {
    process.stderr.write(USAGE);
    process.exit(1);
  }

  const url = normalizeUrl(opts.url);

  if (opts.output === null) {
    const text = await QRCode.toString(url, { type: 'terminal', small: opts.small });
    process.stdout.write(text);
    process.stdout.write(`${url}\n`);
    return;
  }

  let output = opts.output || defaultFileName(url);
  if (!extname(output)) output += '.png';

  const ext = extname(output).toLowerCase();
  if (ext === '.svg') {
    await QRCode.toFile(output, url, { type: 'svg', margin: 2 });
  } else if (ext === '.png') {
    await QRCode.toFile(output, url, { type: 'png', width: opts.width, margin: 2 });
  } else {
    fail('output must end with .png or .svg');
  }
  process.stdout.write(`Saved ${output} for ${url}\n`);
}

main().catch((err: unknown) => fail(err instanceof Error ? err.message : String(err)));
