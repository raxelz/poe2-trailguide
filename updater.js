// Updating in place. Besides the full download, a release carries a small zip of just the app's own files
// (resources/app). It replaces that folder, and the app restarts. It is only for the Electron version named in the file:
// a release that moves to another Electron needs the full download.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFile } = require('child_process');
const zipFile = require('./main/unzip.js');

const patchName = (electron) => `update-for-electron-${electron}.zip`;
const gone = (p) => fs.rmSync(p, { recursive: true, force: true });
// the tar that comes with Windows reads zip files; elsewhere the app reads them itself (main/unzip.js)
const unzip = (zip, to) => new Promise((resolve, reject) => (process.platform !== 'win32' ? resolve(zipFile.unzip(zip, to)) : execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', to], { windowsHide: true }, (e) => (e ? reject(new Error('Could not unpack the update')) : resolve()))));

// what the last update left behind
function tidy(appDir) { for (const p of [appDir + '.old', appDir + '.new', appDir + '.zip']) { try { gone(p); } catch {} } }

// Downloads the patch and puts it where the app is. Throws, leaving the app as it was, if anything is off.
async function install({ appDir, url, digest, version, fetch, progress }) {
  const next = appDir + '.new', old = appDir + '.old', zip = appDir + '.zip';
  tidy(appDir);
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Download failed (HTTP ' + res.status + ')');
    const total = +res.headers.get('content-length') || 0, parts = [];
    let got = 0;
    for await (const part of res.body) { parts.push(part); got += part.length; if (total) progress(Math.min(1, got / total)); }
    const data = Buffer.concat(parts);
    // GitHub says what each file of a release should add up to
    if (digest && digest !== 'sha256:' + crypto.createHash('sha256').update(data).digest('hex')) throw new Error('The download is damaged');
    fs.writeFileSync(zip, data);
    fs.mkdirSync(next);
    await unzip(zip, next);
    const complete = ['main.js', 'preload.js', 'renderer/index.html', 'data/route.json'].every((f) => fs.existsSync(path.join(next, f)));
    if (!complete || JSON.parse(fs.readFileSync(path.join(next, 'package.json'), 'utf8')).version !== version) throw new Error('The download is not version ' + version);
    fs.renameSync(appDir, old);
    try { fs.renameSync(next, appDir); } catch (e) { fs.renameSync(old, appDir); throw e; }
  } finally {
    try { gone(zip); gone(next); } catch {}
  }
}

module.exports = { patchName, tidy, install };
