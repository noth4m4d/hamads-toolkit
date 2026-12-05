// Quick sanity check: every script parses, every file the manifest names exists, and versions match.
// Usage: node scripts/check.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const problems = [];

const files = [...manifest.content_scripts[0].js, ...manifest.content_scripts[0].css, ...Object.values(manifest.icons)];
for (const f of files) if (!fs.existsSync(path.join(root, f))) problems.push(`missing file: ${f}`);
for (const f of manifest.content_scripts[0].js) {
  try {
    execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' });
  } catch (err) {
    problems.push(`syntax error in ${f}: ${String(err.stderr).split('\n').find((l) => /Error/.test(l))}`);
  }
}
if (manifest.version !== pkg.version) problems.push(`version mismatch: manifest ${manifest.version}, package.json ${pkg.version}`);
if (manifest.description.length > 132) problems.push(`manifest description is ${manifest.description.length} characters (max 132)`);

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log(`✓ ${files.length} files present, ${manifest.content_scripts[0].js.length} scripts parse, version ${manifest.version}`);
