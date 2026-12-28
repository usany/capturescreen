# capturescreen

Two command-line tools: `capturescreen` takes a screenshot of any web page, and
`convertscreen` turns Markdown files into one PDF. Requires Node 22.18+.

```sh
npm install        # installs dependencies and builds dist/
npm run setup      # downloads Chromium (once)
npm link           # optional: puts both commands on your PATH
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

Without `npm link`, use `node dist/cli.js <url>` and
`node dist/convert-cli.js <file.md>...`. Run either with `--help` for all options.

From a checkout, `npm start` runs either one: add `--convert` for `convertscreen`,
and put options after `--`.

```sh
npm start -- example.com -W 1920 -o shot.jpg
npm start -- --convert intro.md usage.md -o book.pdf
```

`npm test` builds both commands and runs them against local fixtures.
