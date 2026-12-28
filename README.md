# capturescreen

Capture a screenshot of any web page from the command line. Requires Node 22.18+.

```sh
npm install        # installs dependencies and builds dist/
npm run setup      # downloads Chromium (once)
npm link           # optional: puts `capturescreen` on your PATH
```

```sh
capturescreen example.com
capturescreen example.com -W 1920 -H 1080 -o shot.jpg
capturescreen localhost:3000 --full-page -o shots/
capturescreen example.com -o - > shot.png
```

Without `npm link`, use `node dist/cli.js <url>`. Run with `--help` for all options.

`npm test` builds the CLI and runs it against a local fixture server.
