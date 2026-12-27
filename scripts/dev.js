// `npm start`: runs the app from source under its own name and icon.
// Plain `electron .` shows up everywhere (Task Manager, the taskbar) as "Electron" with Electron's icon. Here the same Electron is set up once under node_modules/.trailguide-dev:
// every file is a hard link to the real one (no space, no copy), except the exe, which is copied and given this app's icon and name (what the release build does).
// The page and main process are still the ones in this folder, so editing them still reloads / restarts the app (TRAILGUIDE_DEV tells main.js it is not the release).
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const { productName } = require('../package.json');
const src = path.join(root, 'node_modules', 'electron', 'dist');
const dir = path.join(root, 'node_modules', '.trailguide-dev');
const name = productName + ' (dev)';
const exe = path.join(dir, name + '.exe');
const icon = path.join(root, 'renderer', 'icon.ico');

// what the set-up depends on: when it changes, it is made again
function stamp() { return [fs.readFileSync(path.join(src, 'version'), 'utf8').trim(), fs.statSync(icon).mtimeMs, name].join('|'); }

function link(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) link(a, b);
    else if (e.name !== 'electron.exe') { try { fs.linkSync(a, b); } catch { fs.copyFileSync(a, b); } } // (another disk: a copy)
  }
}

function setUp() {
  fs.rmSync(dir, { recursive: true, force: true });
  link(src, dir);
  fs.copyFileSync(path.join(src, 'electron.exe'), exe);
  execFileSync(path.join(root, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe'), [exe, '--set-icon', icon,
    '--set-version-string', 'ProductName', name, '--set-version-string', 'FileDescription', name], { stdio: 'inherit' });
  fs.writeFileSync(path.join(dir, 'stamp'), stamp());
}

let run = exe;
try {
  let current = ''; try { current = fs.readFileSync(path.join(dir, 'stamp'), 'utf8'); } catch { /* not made yet */ }
  if (current !== stamp() || !fs.existsSync(exe)) setUp();
} catch (e) {
  console.error('Could not set up the named copy of Electron (' + e.message + '): starting plain Electron, which shows as "Electron" in Task Manager.');
  run = path.join(src, 'electron.exe');
}

if (process.argv.includes('--setup-only')) { console.log(run); process.exit(0); } // (for checking the set-up: nothing is started)
const child = spawn(run, ['.', ...process.argv.slice(2).filter((a) => a !== '--setup-only')], { cwd: root, stdio: 'inherit', env: { ...process.env, TRAILGUIDE_DEV: '1' } });
child.on('exit', (code, signal) => process.exit(signal ? 1 : code ?? 0));
