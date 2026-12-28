# url-qr

Turn a URL into a QR code from the terminal.

## Setup

    npm install     # also compiles src/ to dist/
    npm link        # optional: makes `url-qr` available globally

## Usage

    node dist/index.js https://example.com            # print QR in terminal
    node dist/index.js example.com -s                 # compact terminal QR (https:// assumed)
    node dist/index.js https://example.com -o         # save PNG named after the URL (example.com.png)
    node dist/index.js https://example.com -o qr.png  # save PNG
    node dist/index.js https://example.com -o qr.svg  # save SVG
    node dist/index.js https://example.com -o qr.png -w 800

Run `node dist/index.js --help` for all options.

## Development

The source is TypeScript in `src/`. Run `npm run build` after changing it, or
`npm run typecheck` to check types without emitting.
