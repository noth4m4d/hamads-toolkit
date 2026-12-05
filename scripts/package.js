// Builds the store packages, containing only what the browser needs:
//   dist/hamads-toolkits-v<version>.zip          Chrome Web Store and Microsoft Edge Add-ons
//   dist/hamads-toolkits-v<version>-firefox.zip  Firefox Add-ons (adds Firefox's add-on ID to the manifest)
// Usage: node scripts/package.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const FILES = ['content.css', 'src', 'icons'];

for (const item of FILES) {
  if (!fs.existsSync(path.join(root, item))) throw new Error(`Missing ${item} — run scripts/make-icons.js first?`);
}

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

function zipDir(dir, out) {
  fs.rmSync(out, { force: true });
  const entries = ['manifest.json', ...FILES];
  if (process.platform === 'win32') {
    // Windows' bsdtar writes standard zip entries with forward slashes. (PowerShell's
    // Compress-Archive uses backslashes, which the stores can reject.) Use Windows' own tar.exe:
    // Git Bash ships a GNU tar that can't write zips.
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    execFileSync(tar, ['-a', '-c', '-f', out, ...entries], { cwd: dir, stdio: 'inherit' });
  } else {
    execFileSync('zip', ['-r', '-X', out, ...entries], { cwd: dir, stdio: 'inherit' });
  }
  console.log(`Packaged ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`);
}

// Chrome / Edge: the project folder as it is.
zipDir(root, path.join(dist, `hamads-toolkits-v${manifest.version}.zip`));

// Firefox: same files, plus the add-on ID Firefox requires. Firefox 128+ supports everything used
// here (Manifest V3 content scripts, chrome.storage.local/sync, unlimitedStorage).
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-firefox-'));
try {
  for (const item of FILES) fs.cpSync(path.join(root, item), path.join(stage, item), { recursive: true });
  const ff = {
    ...manifest,
    browser_specific_settings: { gecko: { id: 'hamads-toolkits@noth4m4d.github.io', strict_min_version: '128.0', data_collection_permissions: { required: ['none'] } } },
  };
  fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(ff, null, 2) + '\n');
  zipDir(stage, path.join(dist, `hamads-toolkits-v${manifest.version}-firefox.zip`));
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
