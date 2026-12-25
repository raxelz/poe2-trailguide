'use strict';
// The pictures the page asks for through its own addresses:
//  - p4icon://i/?u=<image url>: each picture is downloaded once, saved under <userData>/icon-cache and served from disk forever after.
//    Pictures placed in <app>/data/icons or <userData>/data/icons (same file name) are used first and never downloaded.
//  - p4data://wiki/<file>: the bundled reward pictures (data/wiki); a copy in <userData>/data/wiki overrides it.
// The disk, the network and the timer are handed in, so this runs on its own in tests with a fake disk and network.

const ICON_HOSTS = ['web.poecdn.com', 'assets.poe.ninja', 'poe.ninja', 'www.pathofexile.com', 'cdn.poe2db.tw']; // (poe2db: the gear pictures on the Character tab)
const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif' };

// fs, path, crypto: node's. userDir(): the user's data folder (<userData>). appDir: where the app's own files are (has data/icons, data/wiki).
// fetch: the network. version: this app's, for the user agent. later: setTimeout.
function createAssets({ fs, path, crypto, userDir, appDir, fetch, version, later = (...a) => setTimeout(...a) }) {
  const inflight = new Map();

  // p4data://wiki/<file> → bundled reward pictures
  function serveData(request) {
    const u = new URL(request.url), name = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
    if (u.host !== 'wiki' || !/^[\w\-.,'()!&% ]+\.(png|jpe?g|webp)$/i.test(name)) return new Response(null, { status: 400 });
    for (const dir of [path.join(userDir(), 'data', 'wiki'), path.join(appDir, 'data', 'wiki')]) {
      try { return new Response(fs.readFileSync(path.join(dir, name)), { headers: { 'Content-Type': MIME[path.extname(name).toLowerCase()] || 'image/jpeg' } }); } catch {}
    }
    return new Response(null, { status: 404 });
  }

  function iconKey(u) {
    const ext = (path.extname(u.pathname).toLowerCase().match(/^\.(png|webp|jpe?g|gif)$/) || ['.png'])[0];
    return crypto.createHash('sha1').update(u.pathname).digest('hex').slice(0, 20) + ext;
  }

  // downloaded once, whichever host has it (one request per picture even if it is shown many times at once)
  async function download(u, key, cacheDir) {
    for (const host of [u.host, ...ICON_HOSTS.filter((h) => h !== u.host)]) {
      try {
        const res = await fetch(`https://${host}${u.pathname}${u.search}`, { headers: { 'User-Agent': `PoE2Trailguide/${version}` } });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 50 || buf.length > 2 * 1024 * 1024) continue;
        fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(path.join(cacheDir, key), buf);
        return buf;
      } catch {}
    }
    return null;
  }

  async function serveIcon(request) {
    let u; try { u = new URL(new URL(request.url).searchParams.get('u')); } catch { return new Response(null, { status: 400 }); }
    if (u.protocol !== 'https:' || !ICON_HOSTS.includes(u.host)) return new Response(null, { status: 403 });
    const key = iconKey(u), type = MIME[path.extname(key)] || 'image/png';
    const headers = { 'Content-Type': type, 'Cache-Control': 'max-age=31536000' };
    const cacheDir = path.join(userDir(), 'icon-cache');
    for (const dir of [path.join(userDir(), 'data', 'icons'), path.join(appDir, 'data', 'icons'), cacheDir]) {
      try { return new Response(fs.readFileSync(path.join(dir, key)), { headers }); } catch {}
    }
    if (!inflight.has(key)) inflight.set(key, download(u, key, cacheDir).finally(() => later(() => inflight.delete(key), 1000)));
    const buf = await inflight.get(key);
    return buf ? new Response(buf, { headers }) : new Response(null, { status: 404 });
  }

  // keep the folder bounded (icons are a few KB each): the oldest go first. Looking at 4,000 files takes over 100 ms, so the rest of the
  // main process gets a turn after every 200 of them.
  async function pruneIconCache(max = 4000) {
    try {
      const dir = path.join(userDir(), 'icon-cache'), files = [];
      for (const f of fs.readdirSync(dir)) {
        files.push({ f, t: fs.statSync(path.join(dir, f)).mtimeMs });
        if (files.length % 200 === 0) await new Promise((r) => setImmediate(r));
      }
      files.sort((a, b) => a.t - b.t);
      for (const { f } of files.slice(0, Math.max(0, files.length - max))) fs.unlinkSync(path.join(dir, f));
    } catch {}
  }

  return { serveData, serveIcon, pruneIconCache };
}

module.exports = { createAssets };
