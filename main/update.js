'use strict';
// The update check: the latest GitHub release against this version (the caller runs it at startup and every 6 hours),
// what the page is told, and installing the small in-place patch. Everything it touches is handed in, so it runs on its own in tests.

// "v0.16.54" -> [0, 16, 54]; anything that is not a number counts as 0, and only the first three parts matter
const verNum = (v) => String(v || '').replace(/^v/i, '').split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] > y[i]; } return false; };

// what the page shows about a release (GitHub's "latest release" answer): its version, notes, where to get it, and the small patch if this app can use one
// (patchName(): the file name of the patch for this Electron, asked only when the app can update itself)
function releaseInfo(d, { version, ownFiles, patchName, platform = 'win32', arch = 'x64' }) {
  const assets = d.assets || [];
  const wanted = { win32: 'win64.zip', linux: `linux-${arch}.tar.gz`, darwin: `mac-${arch}.zip` }[platform] || 'win64.zip';
  // a release without a download for this system leads to its page (Windows takes the first file, as it always has)
  const asset = assets.find((a) => String(a.name).toLowerCase().endsWith(wanted)) || (platform === 'win32' ? assets[0] : undefined);
  const small = ownFiles() && assets.find((a) => a.name === patchName());
  const patch = small ? { url: small.browser_download_url, digest: small.digest || '' } : null;
  return { version: String(d.tag_name || '').replace(/^v/i, ''), name: d.name || d.tag_name, notes: String(d.body || '').slice(0, 4000), page: d.html_url, download: asset ? asset.browser_download_url : d.html_url, size: (small || asset)?.size || 0, patch, current: version };
}

// repo: 'owner/name'. version: this app's. fetch: net.fetch. updater: { patchName(electronVersion), install(...) }.
// ownFiles(): the app's own folder when it can update itself in place, else null. skipVersion(): the version the person chose to skip.
// send(type, data): to the page (does nothing when there is no page). announce(update): a newer version was found.
// relaunch(): restart into the new files. later(fn, ms): setTimeout.
function createUpdates({ repo, version, fetch, updater, ownFiles, electronVersion, skipVersion = () => '', platform, arch, send = () => {}, announce = () => {}, relaunch = () => {}, later = setTimeout }) {
  let update = null, installing = false;

  async function check(manual) {
    try {
      const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PoE2-Trailguide/' + version } });
      if (!r.ok) throw new Error('GitHub HTTP ' + r.status);
      const d = await r.json();
      const info = releaseInfo(d, { version, ownFiles, patchName: () => updater.patchName(electronVersion), platform, arch });
      update = newer(info.version, version) ? info : null;
      send('update', update ? { ...update, skipped: skipVersion() === update.version && !manual } : null);
      if (update) announce(update);
      return { ok: true, update, current: version };
    } catch (e) { return { ok: false, error: String(e.message || e), current: version }; }
  }

  async function install() {
    if (!update?.patch || installing) return { ok: false, error: 'nothing to install' };
    installing = true;
    try {
      await updater.install({ appDir: ownFiles(), url: update.patch.url, digest: update.patch.digest, version: update.version, fetch: (u) => fetch(u), progress: (p) => send('update-progress', p) });
      later(relaunch, 300); // after the page has had its answer
      return { ok: true };
    } catch (e) {
      console.error('Update failed:', e);
      return { ok: false, error: String(e.message || e) };
    } finally { installing = false; }
  }

  return {
    check,
    install,
    current: () => update, // the newer release found, or null
    get: () => (update ? { ...update, skipped: skipVersion() === update.version } : null),
    pageUrl: () => (update ? update.page : `https://github.com/${repo}/releases/latest`),
  };
}

module.exports = { createUpdates, releaseInfo, verNum, newer };
