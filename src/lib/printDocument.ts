// src/lib/printDocument.ts
//
// Render Markdown files to one sanitized, print-ready HTML document.

import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import type { MarkdownFile } from "../types.ts";

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    "img",
    "h1",
    "h2",
    "del",
    "ins",
    "sup",
    "sub",
  ],
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    img: ["src", "alt", "title", "width", "height"],
    "*": ["class"],
  },
  allowedSchemes: ["http", "https", "mailto", "data"],
};

/** Each `.md-file` section starts a new PDF page. */
const PRINT_STYLESHEET = `
  @page { size: A4; margin: 20mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue',
      'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif;
    font-size: 11pt;
    line-height: 1.65;
    color: #0f172a;
  }
  .md-file { break-before: page; }
  .md-file:first-child { break-before: auto; }
  h1, h2, h3, h4 { line-height: 1.3; break-after: avoid; }
  h1 { font-size: 1.9em; margin: 0 0 0.6em; }
  h2 { font-size: 1.45em; margin: 1.4em 0 0.5em; }
  h3 { font-size: 1.2em; margin: 1.2em 0 0.4em; }
  p, ul, ol, blockquote, table { margin: 0 0 0.9em; }
  ul, ol { padding-left: 1.4em; }
  li { margin: 0.2em 0; }
  blockquote {
    margin-left: 0;
    padding: 0.2em 1em;
    border-left: 3px solid #cbd5e1;
    color: #475569;
  }
  pre {
    background: #f1f5f9;
    padding: 0.9em 1.1em;
    border-radius: 6px;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-word;
    break-inside: avoid;
  }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
  pre code { background: none; padding: 0; }
  :not(pre) > code { background: #f1f5f9; padding: 0.15em 0.35em; border-radius: 4px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #cbd5e1; padding: 0.45em 0.7em; text-align: left; }
  th { background: #f8fafc; }
  img { max-width: 100%; }
  .file-name { border-bottom: 2px solid #334155; padding-bottom: 0.3em; }
  hr { border: none; border-top: 1px solid #cbd5e1; margin: 1.5em 0; }
`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** `fileNames` prints each file's name as a heading above its content. */
export function buildPrintDocument(files: MarkdownFile[], fileNames: boolean): string {
  const sections = files
    .map((file) => {
      const rendered = marked.parse(file.content, { async: false, gfm: true }) as string;
      const safe = sanitizeHtml(rendered, SANITIZE_OPTIONS);
      const heading = fileNames ? `<h1 class="file-name">${escapeHtml(file.name)}</h1>` : "";
      return `<section class="md-file">${heading}${safe}</section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Converted markdown</title>
<style>${PRINT_STYLESHEET}</style>
</head>
<body>
${sections}
</body>
</html>`;
}
