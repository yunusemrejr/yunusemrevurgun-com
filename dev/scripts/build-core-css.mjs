#!/usr/bin/env node
/**
 * Zero-dependency core CSS bundler for yunusemrevurgun.com.
 * Concatenates the core stylesheets in exact cascade order, strips comments
 * and redundant whitespace while preserving calc() spacing, custom properties,
 * @media queries, strings, and url(...) values, and writes assets/css/core.bundle.min.css.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const CSS_DIR = path.join(ROOT, 'assets', 'css');
const OUT_FILE = path.join(CSS_DIR, 'core.bundle.min.css');

const CORE_FILES = [
  'variables.css',
  'ui-rebuild.css',
  'ebook.css',
  'field.css',
  'blueprint.css',
  'detail.css',
  'scenery.css',
  'atlas.css',
  'monograph.css',
  'sketch-doodles.css',
  'sketch.css',
];

const isIdentChar = (ch) => /[a-zA-Z0-9_%\-\)\]]/.test(ch);
const isIdentStart = (ch) => /[a-zA-Z0-9_\-\(#\.\[]/.test(ch);

/**
 * Strips /* ... *\/ comments and extra blank lines/indentation while keeping
 * strings, url(...), calc() spacing, custom properties, and @-rules intact.
 */
function stripCssSafely(src) {
  const out = [];
  const len = src.length;
  let i = 0;

  while (i < len) {
    const ch = src[i];

    // Quoted strings: copy verbatim, handling backslash escapes
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out.push(ch);
      i++;
      while (i < len) {
        const c = src[i];
        out.push(c);
        if (c === '\\' && i + 1 < len) {
          out.push(src[i + 1]);
          i += 2;
          continue;
        }
        i++;
        if (c === quote) break;
      }
      continue;
    }

    // url(...) values: copy verbatim when unquoted or delegate to string branch
    if (
      (ch === 'u' || ch === 'U') &&
      src.slice(i, i + 4).toLowerCase() === 'url('
    ) {
      out.push(src.slice(i, i + 4));
      i += 4;
      while (i < len && /\s/.test(src[i])) {
        i++;
      }
      if (i < len && (src[i] === '"' || src[i] === "'")) {
        const quote = src[i];
        out.push(quote);
        i++;
        while (i < len) {
          const c = src[i];
          out.push(c);
          if (c === '\\' && i + 1 < len) {
            out.push(src[i + 1]);
            i += 2;
            continue;
          }
          i++;
          if (c === quote) break;
        }
        while (i < len && src[i] !== ')') {
          if (!/\s/.test(src[i])) out.push(src[i]);
          i++;
        }
        if (i < len && src[i] === ')') {
          out.push(')');
          i++;
        }
      } else {
        while (i < len) {
          const c = src[i];
          if (c === '\\' && i + 1 < len) {
            out.push(c, src[i + 1]);
            i += 2;
            continue;
          }
          out.push(c);
          i++;
          if (c === ')') break;
        }
      }
      continue;
    }

    // CSS comments /* ... */
    if (ch === '/' && src[i + 1] === '*') {
      const prev = out.length ? out[out.length - 1] : '';
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? len : end + 2;
      const next = i < len ? src[i] : '';
      if (isIdentChar(prev) && isIdentStart(next)) {
        out.push(' ');
      }
      continue;
    }

    // Collapse horizontal whitespace runs while preserving calc() single spaces
    if (ch === ' ' || ch === '\t') {
      const prev = out.length ? out[out.length - 1] : '';
      while (i < len && (src[i] === ' ' || src[i] === '\t')) i++;
      const next = i < len ? src[i] : '';
      if (prev && prev !== '\n' && next && next !== '\n' && next !== '\r') {
        out.push(' ');
      }
      continue;
    }

    // Normalize line endings and drop empty lines
    if (ch === '\r' || ch === '\n') {
      while (i < len && (src[i] === '\r' || src[i] === '\n' || src[i] === ' ' || src[i] === '\t')) {
        i++;
      }
      if (out.length && out[out.length - 1] !== '\n') {
        // Trim trailing space before newline
        if (out[out.length - 1] === ' ') out.pop();
        out.push('\n');
      }
      continue;
    }

    out.push(ch);
    i++;
  }

  return out.join('').trim() + '\n';
}

const chunks = [];
const included = [];
const skipped = [];

for (const file of CORE_FILES) {
  const fullPath = path.join(CSS_DIR, file);
  if (!fs.existsSync(fullPath)) {
    skipped.push(file);
    continue;
  }
  const raw = fs.readFileSync(fullPath, 'utf8');
  const cleaned = stripCssSafely(raw);
  chunks.push(`/* ${file} */\n${cleaned}`);
  included.push(file);
}

const output = chunks.join('');
fs.writeFileSync(OUT_FILE, output, 'utf8');

const bytes = Buffer.byteLength(output, 'utf8');
const kb = (bytes / 1024).toFixed(2);
console.log(
  `Built ${path.relative(ROOT, OUT_FILE)}: ${included.length} files (${bytes} bytes / ${kb} KB)`
);
if (skipped.length) {
  console.log(`Skipped missing optional files: ${skipped.join(', ')}`);
}
