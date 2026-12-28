# capturescreen

Three command-line tools: `capturescreen` takes a screenshot of any web page,
`convertscreen` turns Markdown files into one PDF, and `url-qr` turns a URL into
a QR code. Requires Node 22.18+.

```sh
npm install        # installs dependencies and builds dist/
npm run setup      # downloads Chromium (once)
npm link           # optional: puts all three commands on your PATH
```

```sh
capturescreen example.com
capturescreen example.com -W 1920 -H 1080 -o shot.jpg
capturescreen localhost:3000 --full-page -o shots/
capturescreen example.com -o - > shot.png
```

```sh
convertscreen notes.md                      # writes converted.pdf
convertscreen intro.md usage.md -o book.pdf # in this order, each on a new page
convertscreen "docs/*.md" -o - > docs.pdf
```

```sh
url-qr example.com                  # prints the QR code; -s for a compact one
url-qr example.com -o               # writes example.com.png
url-qr example.com -o qr.png -w 800
url-qr example.com -o qr.svg
```

Without `npm link`, use `node dist/cli.js <url>`,
`node dist/convert-cli.js <file.md>...` and `node dist/qr-cli.js <url>`. Run any of them with `--help` for all options.

From a checkout, `npm start` runs any of them: add `--convert` for `convertscreen` or
`--qr` for `url-qr`, and put options after `--`.

```sh
npm start -- example.com -W 1920 -o shot.jpg
npm start -- --convert intro.md usage.md -o book.pdf
npm start -- --qr example.com -o qr.png
```

`npm test` builds all three commands and runs them against local fixtures.
