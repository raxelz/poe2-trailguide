// Builds the download for the system it runs on: Electron with this app inside.
//   Windows: dist/PoE2-Trailguide-win64.zip (and the small update zip). Linux: -linux-x64.tar.gz. macOS: -mac-arm64.zip.
// Run it with `npm run package`. It also writes dist/notes.md, this version's part of the changelog.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { patchName } = require('../updater');

const root = path.join(__dirname, '..');
const { version, productName } = require('../package.json');
const electron = path.join(root, 'node_modules', 'electron', 'dist');
const dist = path.join(root, 'dist');
const out = path.join(dist, productName);
const APP = ['main.js', 'preload.js', 'pricecheck.js', 'ratelimit.js', 'alerts.js', 'iteminfo.js', 'updater.js', 'package.json', 'main', 'renderer', 'data'];
const DOCS = ['README.md', 'LICENSE', 'HOW TO INSTALL.txt', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.txt'];

const notes = require('./notes'); // fails early if the changelog has nothing for this version
const electronMissing = () => { throw new Error('Electron is missing. Run: npm install, then npx install-electron'); };
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
const copyApp = (to) => { for (const f of [...APP, ...DOCS]) fs.cpSync(path.join(root, f), path.join(to, f), { recursive: true }); };
const done = (f) => console.log(`Version ${version}: ${f} (${(fs.statSync(f).size / 1e6).toFixed(1)} MB)`);

function windows() {
  if (!fs.existsSync(path.join(electron, 'electron.exe'))) electronMissing();
  const zip = path.join(dist, 'PoE2-Trailguide-win64.zip'); // the app's update check looks for "win64.zip"
  fs.rmSync(out, { recursive: true, force: true });
  fs.rmSync(zip, { force: true });
  fs.cpSync(electron, out, { recursive: true });
  fs.renameSync(path.join(out, 'electron.exe'), path.join(out, productName + '.exe'));
  // the exe's own icon and name, which Windows shows in Explorer, shortcuts and the taskbar
  run(path.join(root, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe'), [path.join(out, productName + '.exe'), '--set-icon', path.join(root, 'renderer', 'icon.ico'),
    '--set-version-string', 'ProductName', productName, '--set-version-string', 'FileDescription', productName]);
  fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true }); // Electron's welcome app
  fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
  copyApp(path.join(out, 'resources', 'app'));
  for (const f of ['README.md', 'LICENSE', 'HOW TO INSTALL.txt']) fs.copyFileSync(path.join(root, f), path.join(out, f));

  // the tar that comes with Windows writes zip files (the one in Git Bash does not)
  const makeZip = (file, from, names) => run(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', file, '-C', from, ...names]);
  makeZip(zip, dist, [productName]);
  // the small download that an installed copy updates itself with: just resources/app (Windows and Linux use the same one)
  for (const f of fs.readdirSync(dist)) if (f.startsWith('update-for-electron-')) fs.rmSync(path.join(dist, f));
  const patch = path.join(dist, patchName(fs.readFileSync(path.join(electron, 'version'), 'utf8').trim().replace(/^v/, '')));
  makeZip(patch, path.join(out, 'resources', 'app'), [...APP, ...DOCS]);
  return [zip, patch];
}

function linux() {
  if (!fs.existsSync(path.join(electron, 'electron'))) electronMissing();
  const tar = path.join(dist, `PoE2-Trailguide-linux-${process.arch}.tar.gz`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(electron, out, { recursive: true, verbatimSymlinks: true });
  fs.renameSync(path.join(out, 'electron'), path.join(out, 'poe2-trailguide'));
  fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true });
  fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
  copyApp(path.join(out, 'resources', 'app'));
  for (const f of ['README.md', 'LICENSE', 'HOW TO INSTALL.txt']) fs.copyFileSync(path.join(root, f), path.join(out, f));
  run('tar', ['-czf', tar, '-C', dist, productName]);
  return [tar];
}

// an app bundle, signed ad hoc (no Apple developer account), so macOS asks before opening it the first time
function mac() {
  const bundle = path.join(electron, 'Electron.app');
  if (!fs.existsSync(bundle)) electronMissing();
  const app = path.join(dist, productName + '.app'), res = path.join(app, 'Contents', 'Resources');
  const zip = path.join(dist, `PoE2-Trailguide-mac-${process.arch}.zip`);
  fs.rmSync(app, { recursive: true, force: true });
  fs.rmSync(zip, { force: true });
  fs.mkdirSync(dist, { recursive: true });
  run('ditto', [bundle, app]); // keeps the links inside the bundle as they are
  fs.rmSync(path.join(res, 'default_app.asar'), { force: true });
  copyApp(path.join(res, 'app'));
  run('sips', ['-s', 'format', 'icns', path.join(root, 'renderer', 'icon.png'), '--out', path.join(res, 'electron.icns')]);
  const plist = path.join(app, 'Contents', 'Info.plist');
  for (const [key, value] of [['CFBundleIdentifier', 'io.github.raxelz.poe2-trailguide'], ['CFBundleName', productName], ['CFBundleDisplayName', productName],
    ['CFBundleShortVersionString', version], ['CFBundleVersion', version], ['NSAppleEventsUsageDescription', 'Price check presses Ctrl+C in the game.']]) run('plutil', ['-replace', key, '-string', value, plist]);
  run('codesign', ['--force', '--deep', '--sign', '-', app]);
  run('ditto', ['-c', '-k', '--keepParent', app, zip]);
  return [zip];
}

const files = ({ win32: windows, linux, darwin: mac })[process.platform]();
fs.writeFileSync(path.join(dist, 'notes.md'), notes);
files.forEach(done);
