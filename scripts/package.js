// Builds the Windows download, dist/P4wny-PoE2-Companion-win64.zip: Electron with this app in resources/app.
// Run it with `npm run package`. It also writes dist/notes.md, this version's part of the changelog.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const { version, productName } = require('../package.json');
const electron = path.join(root, 'node_modules', 'electron', 'dist');
const dist = path.join(root, 'dist');
const out = path.join(dist, productName);
const zip = path.join(dist, 'P4wny-PoE2-Companion-win64.zip'); // the app's update check looks for "win64.zip"
const APP = ['main.js', 'preload.js', 'pricecheck.js', 'package.json', 'renderer', 'data'];
const DOCS = ['README.md', 'LICENSE', 'HOW TO INSTALL.txt', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.txt'];

if (!fs.existsSync(path.join(electron, 'electron.exe'))) throw new Error('Electron for Windows is missing. Run: npm install, then npx install-electron');
const log = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
const notes = log.split(/^## /m).find((s) => s.split('\n')[0].trim() === version);
if (!notes) throw new Error(`CHANGELOG.md has no "## ${version}" section`);

fs.rmSync(out, { recursive: true, force: true });
fs.rmSync(zip, { force: true });
fs.cpSync(electron, out, { recursive: true });
fs.renameSync(path.join(out, 'electron.exe'), path.join(out, productName + '.exe'));
fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true }); // Electron's welcome app
fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
for (const f of [...APP, ...DOCS]) fs.cpSync(path.join(root, f), path.join(out, 'resources', 'app', f), { recursive: true });
for (const f of ['README.md', 'LICENSE', 'HOW TO INSTALL.txt']) fs.copyFileSync(path.join(root, f), path.join(out, f));

// the tar that comes with Windows writes zip files (the one in Git Bash does not)
execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', dist, productName], { stdio: 'inherit' });
fs.writeFileSync(path.join(dist, 'notes.md'), notes.slice(notes.indexOf('\n') + 1).trim() + '\n');
console.log(`Version ${version}: ${zip} (${Math.round(fs.statSync(zip).size / 1e6)} MB)`);
