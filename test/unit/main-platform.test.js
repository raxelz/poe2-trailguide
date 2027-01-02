// main/platform.js and main/unzip.js: the Linux and macOS places, key presses and the update zip.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const p = require('../../main/platform.js');
const { unzip } = require('../../main/unzip.js');
const { releaseInfo } = require('../../main/update.js');

const HOME = '/home/me';
const disk = (files = {}, folders = {}) => ({
  realpathSync: (f) => f,
  readFileSync: (f) => { if (!(f in files)) throw new Error('ENOENT'); return files[f]; },
  readdirSync: (f) => { if (!(f in folders)) throw new Error('ENOENT'); return folders[f]; },
});
const vdf = { [`${HOME}/.local/share/Steam/steamapps/libraryfolders.vdf`]: '"libraryfolders" { "1" { "path"  "/mnt/games/SteamLibrary" } }' };

test('Linux: the log and the game folder are looked for in every Steam library', () => {
  const at = { platform: 'linux', home: HOME, fs: disk(vdf) };
  assert.ok(p.unixLogPaths(at).includes('/mnt/games/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt'));
  assert.ok(p.unixGameDirs(at).includes('/mnt/games/SteamLibrary/steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile 2'));
});

test('macOS: Steam, the game’s own folders and CrossOver bottles', () => {
  const bottles = `${HOME}/Library/Application Support/CrossOver/Bottles`;
  const logs = p.unixLogPaths({ platform: 'darwin', home: HOME, fs: disk({}, { [bottles]: ['PoE'] }) });
  assert.ok(logs.includes(`${HOME}/Library/Application Support/Steam/steamapps/common/Path of Exile 2/logs/Client.txt`));
  assert.ok(logs.includes(`${HOME}/Library/Caches/com.GGG.PathOfExile2/Logs/Client.txt`));
  assert.ok(logs.includes(`${bottles}/PoE/drive_c/Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt`));
});

test('Windows adds no game folders here', () => assert.deepEqual(p.unixGameDirs({ platform: 'win32' }), []));

test('copy key: each system’s ways, and a failure is reported, not thrown', async () => {
  const ran = [];
  const keys = p.copyKeys('linux', (cmd, args, opts, done) => { ran.push(cmd); done(cmd === 'xdotool' ? new Error('not found') : null, '', ''); });
  assert.deepEqual(await keys[0](), { ok: false, error: 'xdotool: not found' });
  assert.deepEqual(await keys[1](), { ok: true });
  assert.deepEqual(ran, ['xdotool', 'ydotool']);
  assert.equal(p.copyKeys('darwin').length, 2);
  assert.equal(p.copyKeys('win32').length, 0);
  assert.match(p.copyHint('linux', ['x']), /xdotool/);
  assert.match(p.copyHint('darwin', ['x']), /Accessibility/);
  assert.match(p.copyHint('win32', []), /No item/);
});

test('icons: .ico on Windows, pictures elsewhere, and they are there', () => {
  assert.equal(p.iconFile('win32'), 'icon.ico');
  for (const f of [p.iconFile('linux'), p.trayIconFile('linux'), p.trayIconFile('darwin')]) assert.ok(fs.existsSync(path.join(__dirname, '../../renderer', f)), f);
});

test('update: each system gets its own download, or the release page when there is none', () => {
  const asset = (name) => ({ name, browser_download_url: 'u/' + name });
  const d = { tag_name: 'v2.0.0', html_url: 'page', assets: ['PoE2-Trailguide-win64.zip', 'PoE2-Trailguide-linux-x64.tar.gz', 'PoE2-Trailguide-mac-arm64.zip'].map(asset) };
  const get = (platform, arch, release = d) => releaseInfo(release, { version: '1.0.0', ownFiles: () => null, patchName: () => '', platform, arch }).download;
  assert.equal(get('win32', 'x64'), 'u/PoE2-Trailguide-win64.zip');
  assert.equal(get('linux', 'x64'), 'u/PoE2-Trailguide-linux-x64.tar.gz');
  assert.equal(get('darwin', 'arm64'), 'u/PoE2-Trailguide-mac-arm64.zip');
  assert.equal(get('darwin', 'x64'), 'page');
});

// a zip as tools write them: a local header and data for each file, the list of files, the end record
function zipOf(files) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), body = zlib.deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(n.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(body.length, 20); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(local, n, body); list.push(entry, n); at += 30 + n.length + body.length;
  }
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length / 2, 10); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...list, end]);
}

test('copying goes round the ways again until an item arrives: on Linux a press made while the hotkey is held never reaches the game', async () => {
  const pressed = [], way = (name, ok = true) => async () => { pressed.push(name); return ok ? { ok } : { ok, error: name + ': not found' }; };
  let waits = 0;
  assert.deepEqual(await p.copyUntilFound([way('xdotool'), way('ydotool', false)], async () => (++waits === 2 ? 'item' : null)), { text: 'item', errors: [] });
  assert.deepEqual(pressed, ['xdotool', 'ydotool', 'xdotool']);
  pressed.length = 0;
  assert.deepEqual(await p.copyUntilFound([way('xdotool'), way('ydotool', false)], async () => null), { text: null, errors: ['ydotool: not found'] });
  assert.equal(pressed.length, 6); // three rounds, then it is taken that there is no item there
  pressed.length = 0;
  assert.deepEqual(await p.copyUntilFound([way('xdotool', false), way('ydotool', false)], async () => 'never asked'), { text: null, errors: ['xdotool: not found', 'ydotool: not found'] });
  assert.equal(pressed.length, 2); // nothing can press a key: no point in going round again
});

test('unzip: unpacks, and refuses a file that would land outside the folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-zip-')), zip = path.join(dir, 'a.zip'), to = path.join(dir, 'out');
  fs.writeFileSync(zip, zipOf({ 'main.js': 'hello', 'renderer/index.html': '<p>' }));
  unzip(zip, to);
  assert.equal(fs.readFileSync(path.join(to, 'renderer/index.html'), 'utf8'), '<p>');
  fs.writeFileSync(zip, zipOf({ '../evil': 'x' }));
  assert.throws(() => unzip(zip, to), /unsafe/);
  fs.rmSync(dir, { recursive: true, force: true });
});
