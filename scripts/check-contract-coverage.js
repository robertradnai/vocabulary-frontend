#!/usr/bin/env node
// Checks that every acceptance row of ARCHITECTURE.md has exactly one contract test
// and that no test names an unknown row. A contract test is identified by its title,
// `it('<ROW-ID>: ...')`, in any src/**/*.spec.ts (`xit` = known deviation, `fit` also match).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const ROW_ID = /FE-[A-Z]+-[0-9]+/;

function rowIds(markdown) {
  const ids = new Set();
  for (const line of markdown.split('\n')) {
    // First cell of a table row, e.g. "| FE-API-1 | ... |"
    const match = /^\s*\|\s*([^|]*?)\s*\|/.exec(line);
    if (match && new RegExp(`^${ROW_ID.source}$`).test(match[1]) && !match[1].startsWith('FE-DEV-')) {
      ids.add(match[1]);
    }
  }
  return ids;
}

function specFiles(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(specFiles(full));
    } else if (entry.name.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

const rows = rowIds(fs.readFileSync(path.join(root, 'ARCHITECTURE.md'), 'utf8'));
const tests = new Map();
const titlePattern = new RegExp(`\\b[xf]?it\\(\\s*['"\`](${ROW_ID.source}):`, 'g');
for (const file of specFiles(path.join(root, 'src'))) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(titlePattern)) {
    const id = match[1];
    if (!tests.has(id)) {
      tests.set(id, []);
    }
    tests.get(id).push(path.relative(root, file));
  }
}

const errors = [];
for (const id of rows) {
  const files = tests.get(id) || [];
  if (files.length === 0) {
    errors.push(`${id}: no contract test`);
  } else if (files.length > 1) {
    errors.push(`${id}: ${files.length} contract tests (${files.join(', ')})`);
  }
}
for (const [id, files] of tests) {
  if (!rows.has(id)) {
    errors.push(`${id}: test in ${files.join(', ')} names no row of ARCHITECTURE.md`);
  }
}

if (errors.length > 0) {
  console.error('Contract coverage check failed:\n  ' + errors.join('\n  '));
  process.exit(1);
}
console.log(`Contract coverage OK: ${rows.size} rows, one test each.`);
