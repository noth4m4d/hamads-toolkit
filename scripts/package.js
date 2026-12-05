// Builds dist/hamads-power-tools-v<version>.zip containing only what Chrome needs.
// Usage: node scripts/package.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const INCLUDE = ['manifest.json', 'content.css', 'src', 'icons'];

for (const item of INCLUDE) {
  if (!fs.existsSync(path.join(root, item))) throw new Error(`Missing ${item} — run scripts/make-icons.js first?`);
}

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const out = path.join(dist, `hamads-power-tools-v${version}.zip`);
fs.rmSync(out, { force: true });

if (process.platform === 'win32') {
  // Windows' bsdtar writes standard zip entries with forward slashes. (PowerShell's
  // Compress-Archive uses backslashes, which the Chrome Web Store can reject.)
  // Use Windows' own tar.exe explicitly; Git Bash ships a GNU tar that can't write zips.
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-c', '-f', path.relative(root, out), ...INCLUDE], { cwd: root, stdio: 'inherit' });
} else {
  execFileSync('zip', ['-r', '-X', out, ...INCLUDE], { cwd: root, stdio: 'inherit' });
}

console.log(`Packaged ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`);
