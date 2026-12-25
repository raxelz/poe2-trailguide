// main/assets.js on a fake disk and network: the p4icon:// pictures (disk first, downloaded once), the p4data:// reward pictures, and keeping the icon cache bounded.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { createAssets } = require('../../main/assets.js');

const USER = path.join('C:', 'u', 'userData'), APP = path.join('C:', 'a', 'app');
const CACHE = path.join(USER, 'icon-cache');
const keyOf = (pathname, ext) => crypto.createHash('sha1').update(pathname).digest('hex').slice(0, 20) + ext;
const iconUrl = (target) => 'p4icon://i/?u=' + encodeURIComponent(target);

function world({ files = {}, net = [{ ok: true, size: 100 }], failMkdir = false, failWrite = false } = {}) {
  const log = [], later = [];
  const disk = new Map(Object.entries(files).map(([p, v]) => [p, typeof v === 'number' ? { size: v, mtime: 1 } : v]));
  let i = 0;
  const w = { failMkdir, failWrite };
  const fs = {
    readFileSync: (p) => { log.push(['read', p]); if (!disk.has(p)) throw new Error('ENOENT'); return Buffer.alloc(disk.get(p).size, 7); },
    readdirSync: (d) => { const n = [...disk.keys()].filter((p) => path.dirname(p) === d).map((p) => path.basename(p)); if (!n.length) throw new Error('ENOENT'); return n; },
    statSync: (p) => ({ mtimeMs: disk.get(p).mtime }),
    unlinkSync: (p) => { log.push(['unlink', p]); disk.delete(p); },
    mkdirSync: (p, o) => { log.push(['mkdir', p, o]); if (w.failMkdir) throw new Error('EACCES'); },
    writeFileSync: (p, d) => { log.push(['write', p, d.length]); if (w.failWrite) throw new Error('EACCES'); disk.set(p, { size: d.length, mtime: 9 }); },
  };
  const fetch = async (u, o) => {
    log.push(['fetch', u, o]);
    const r = net[Math.min(i++, net.length - 1)];
    if (r.throws) throw new Error('offline');
    return { ok: r.ok, arrayBuffer: async () => { if (r.bodyThrows) throw new Error('body'); return new Uint8Array(r.size ?? 100).fill(9).buffer; } }; // a refused answer still has a body, which must not be used
  };
  const a = createAssets({ fs, path, crypto, userDir: () => USER, appDir: APP, fetch, version: '1.2.3', later: (fn, ms) => { later.push([fn, ms]); } });
  return { a, log, disk, later, fetches: () => log.filter((l) => l[0] === 'fetch') };
}
const bodyOf = async (res) => Buffer.from(await res.arrayBuffer());

// ---- p4data://wiki ----
test('data: the user\'s own copy of a reward picture wins over the shipped one, with the right type', async () => {
  const t = world({ files: { [path.join(USER, 'data', 'wiki', 'Foo.png')]: 5, [path.join(APP, 'data', 'wiki', 'Foo.png')]: 9, [path.join(APP, 'data', 'wiki', 'b.webp')]: 3, [path.join(APP, 'data', 'wiki', 'c.JPG')]: 4, [path.join(APP, 'data', 'wiki', 'd.jpeg')]: 2 } });
  let res = t.a.serveData({ url: 'p4data://wiki/Foo.png' });
  assert.equal(res.status, 200);
  assert.equal((await bodyOf(res)).length, 5);
  assert.equal(res.headers.get('Content-Type'), 'image/png');
  assert.equal((await bodyOf(t.a.serveData({ url: 'p4data://wiki/b.webp' }))).length, 3);
  assert.equal(t.a.serveData({ url: 'p4data://wiki/b.webp' }).headers.get('Content-Type'), 'image/webp');
  assert.equal(t.a.serveData({ url: 'p4data://wiki/c.JPG' }).headers.get('Content-Type'), 'image/jpeg');
  assert.equal(t.a.serveData({ url: 'p4data://wiki/d.jpeg' }).headers.get('Content-Type'), 'image/jpeg');
});

test('data: names with spaces, commas, brackets and apostrophes are fine; the address is decoded first', async () => {
  const names = ['a b.png', 'x(1).jpg', "it's.jpeg", 'a,b.PNG', 'A&B! 100%.webp', 'a.b.png', 'v1.2-x_y.webp'];
  const files = Object.fromEntries(names.map((n) => [path.join(APP, 'data', 'wiki', n), 4]));
  const t = world({ files });
  for (const n of names) assert.equal(t.a.serveData({ url: 'p4data://wiki/' + encodeURIComponent(n).replace(/'/g, '%27') }).status, 200, n);
  assert.equal(t.a.serveData({ url: 'p4data://wiki/a%20b.png' }).status, 200);
  assert.equal(t.a.serveData({ url: 'p4data://wiki/a,b.PNG' }).headers.get('Content-Type'), 'image/png'); // the ending may be in capitals
  assert.equal(t.a.serveData({ url: 'p4data://wiki/A%26B!%20100%25.webp' }).headers.get('Content-Type'), 'image/webp');
});

test('data: only the wiki host and picture files are served (400); a missing picture is 404', () => {
  const t = world({ files: { [path.join(APP, 'data', 'wiki', 'Foo.png')]: 4 } });
  for (const url of ['p4data://other/Foo.png', 'p4data://wiki/Foo.txt', 'p4data://wiki/', 'p4data://wiki/Foo', 'p4data://wiki/x.gif', 'p4data://wiki/a/b.png', 'p4data://wiki/..%2FFoo.png', 'p4data://wiki/Foo.png.exe', 'p4data://wiki/%00.png', 'p4data://wiki/.png', 'p4data://wiki/ .png.txt']) {
    assert.equal(t.a.serveData({ url }).status, 400, url);
  }
  assert.equal(t.a.serveData({ url: 'p4data://wiki/missing.png' }).status, 404);
  assert.equal(t.a.serveData({ url: 'p4data://wiki//Foo.png' }).status, 200); // extra slashes in front are dropped
  assert.throws(() => t.a.serveData({ url: 'p4data://wiki/%E0%A4%A.png' }), URIError); // an address that cannot be decoded is an error, as before
});

// ---- p4icon ----
const TARGET = 'https://web.poecdn.com/gen/image/abc/Gem.png';
const KEY = keyOf('/gen/image/abc/Gem.png', '.png');

test('icon: a picture on disk is served as it is, with its type and a year of caching; no network', async () => {
  const t = world({ files: { [path.join(CACHE, KEY)]: 77 } });
  const res = await t.a.serveIcon({ url: iconUrl(TARGET) });
  assert.equal(res.status, 200);
  assert.equal((await bodyOf(res)).length, 77);
  assert.equal(res.headers.get('Content-Type'), 'image/png');
  assert.equal(res.headers.get('Cache-Control'), 'max-age=31536000');
  assert.deepEqual(t.fetches(), []);
});

test('icon: the user\'s own pictures come first, then the app\'s, then the downloaded cache', async () => {
  const mine = path.join(USER, 'data', 'icons', KEY), shipped = path.join(APP, 'data', 'icons', KEY), cached = path.join(CACHE, KEY);
  const sizes = async (files) => (await bodyOf(await world({ files }).a.serveIcon({ url: iconUrl(TARGET) }))).length;
  assert.equal(await sizes({ [mine]: 1, [shipped]: 2, [cached]: 3 }), 1);
  assert.equal(await sizes({ [shipped]: 2, [cached]: 3 }), 2);
  assert.equal(await sizes({ [cached]: 3 }), 3);
  const t = world({ files: { [mine]: 1, [shipped]: 2, [cached]: 3 } });
  await t.a.serveIcon({ url: iconUrl(TARGET) });
  assert.deepEqual(t.log, [['read', mine]]);
});

test('icon: the file name comes from the picture\'s path (first 20 hex of its sha1) and keeps a known extension, .png otherwise', async () => {
  for (const [p, ext] of [['/a/x.png', '.png'], ['/a/x.webp', '.webp'], ['/a/x.jpg', '.jpg'], ['/a/x.jpeg', '.jpeg'], ['/a/x.gif', '.gif'], ['/a/x.PNG', '.png'], ['/a/x.JPG', '.jpg'], ['/a/x', '.png'], ['/a/x.bmp', '.png'], ['/a/x.svg', '.png'], ['/a/x.jpegx', '.png'], ['/a/x.gifs', '.png'], ['/a/x.webpp', '.png']]) {
    const t = world({ files: { [path.join(CACHE, keyOf(p, ext))]: 10 } });
    const res = await t.a.serveIcon({ url: iconUrl('https://poe.ninja' + p + '?v=1') }); // the query is not part of the name
    assert.equal(res.status, 200, p);
    assert.deepEqual(t.fetches(), [], p + ': found on disk under its name');
    assert.equal(res.headers.get('Content-Type'), { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif' }[ext], p);
  }
});

test('icon: a bad or missing address is 400, a link that is not https or not on a known host is 403', async () => {
  const t = world();
  for (const url of ['p4icon://i/', 'p4icon://i/?u=', 'p4icon://i/?u=notaurl', 'p4icon://i/?u=%2Fjust%2Fa%2Fpath']) assert.equal((await t.a.serveIcon({ url })).status, 400, url);
  for (const target of ['http://web.poecdn.com/a.png', 'https://evil.example/a.png', 'https://poecdn.com/a.png', 'ftp://poe.ninja/a.png', 'https://web.poecdn.com.evil.example/a.png', 'file:///c:/a.png']) {
    assert.equal((await t.a.serveIcon({ url: iconUrl(target) })).status, 403, target);
  }
  assert.deepEqual(t.fetches(), []);
  for (const host of ['web.poecdn.com', 'assets.poe.ninja', 'poe.ninja', 'www.pathofexile.com', 'cdn.poe2db.tw']) {
    assert.notEqual((await world().a.serveIcon({ url: iconUrl('https://' + host + '/a.png') })).status, 403, host);
  }
});

test('icon: not on disk yet: downloaded from the picture\'s own host with the app\'s user agent, saved, served', async () => {
  const t = world({ net: [{ ok: true, size: 123 }] });
  const res = await t.a.serveIcon({ url: iconUrl(TARGET + '?scale=1') });
  assert.equal(res.status, 200);
  assert.equal((await bodyOf(res)).length, 123);
  assert.deepEqual(t.fetches(), [['fetch', 'https://web.poecdn.com/gen/image/abc/Gem.png?scale=1', { headers: { 'User-Agent': 'PoE2Trailguide/1.2.3' } }]]);
  assert.ok(t.log.some((l) => l[0] === 'mkdir' && l[1] === CACHE && l[2].recursive === true));
  assert.equal(t.disk.get(path.join(CACHE, KEY)).size, 123);
  const again = await t.a.serveIcon({ url: iconUrl(TARGET) }); // now from disk
  assert.equal(again.status, 200);
  assert.equal(t.fetches().length, 1);
});

test('icon: when the first host fails the others are tried in order, once each, never the same host twice', async () => {
  const t = world({ net: [{ ok: false }, { throws: 1 }, { ok: true, size: 10 }, { ok: true, size: 100 }] });
  const res = await t.a.serveIcon({ url: iconUrl('https://poe.ninja/x/a.png') });
  assert.equal(res.status, 200);
  assert.deepEqual(t.fetches().map((f) => new URL(f[1]).host), ['poe.ninja', 'web.poecdn.com', 'assets.poe.ninja', 'www.pathofexile.com']); // a 10-byte answer is no picture: keep trying
  const none = world({ net: [{ ok: false }] });
  assert.equal((await none.a.serveIcon({ url: iconUrl('https://poe.ninja/x/a.png') })).status, 404);
  assert.deepEqual(none.fetches().map((f) => new URL(f[1]).host), ['poe.ninja', 'web.poecdn.com', 'assets.poe.ninja', 'www.pathofexile.com', 'cdn.poe2db.tw']);
});

test('icon: an answer under 50 bytes or over 2 MB is not a picture; 50 bytes and exactly 2 MB are', async () => {
  const sizes = async (size) => (await world({ net: [{ ok: true, size }] }).a.serveIcon({ url: iconUrl(TARGET) })).status;
  assert.equal(await sizes(49), 404);
  assert.equal(await sizes(50), 200);
  assert.equal(await sizes(2 * 1024 * 1024), 200);
  assert.equal(await sizes(2 * 1024 * 1024 + 1), 404);
  assert.equal(await sizes(0), 404);
});

test('icon: a body that cannot be read or a disk that refuses the file moves on to the next host; the picture is not served if none works', async () => {
  const body = world({ net: [{ ok: true, size: 100, bodyThrows: true }, { ok: true, size: 100 }] });
  assert.equal((await body.a.serveIcon({ url: iconUrl(TARGET) })).status, 200);
  assert.equal(body.fetches().length, 2);
  const disk = world({ net: [{ ok: true, size: 100 }], failWrite: true });
  assert.equal((await disk.a.serveIcon({ url: iconUrl(TARGET) })).status, 404);
  assert.equal(disk.fetches().length, 5); // every host tried, the save failing each time
  const dir = world({ net: [{ ok: true, size: 100 }], failMkdir: true });
  assert.equal((await dir.a.serveIcon({ url: iconUrl(TARGET) })).status, 404);
});

test('icon: the same picture asked for many times at once is downloaded once; the lock is let go a second later', async () => {
  const t = world({ net: [{ ok: false }] });
  const rs = await Promise.all([1, 2, 3].map(() => t.a.serveIcon({ url: iconUrl(TARGET) })));
  assert.deepEqual(rs.map((r) => r.status), [404, 404, 404]);
  assert.equal(t.fetches().length, 5); // one round of hosts, not three
  assert.equal(t.later.length, 1);
  assert.equal(t.later[0][1], 1000);
  await t.a.serveIcon({ url: iconUrl(TARGET) }); // before the lock is let go: shares the finished answer, no new request
  assert.equal(t.fetches().length, 5);
  t.later[0][0]();
  await t.a.serveIcon({ url: iconUrl(TARGET) }); // after: tries again
  assert.equal(t.fetches().length, 10);
});

test('icon: different pictures are downloaded separately', async () => {
  const t = world({ net: [{ ok: true, size: 100 }] });
  await Promise.all([t.a.serveIcon({ url: iconUrl('https://poe.ninja/a.png') }), t.a.serveIcon({ url: iconUrl('https://poe.ninja/b.png') })]);
  assert.equal(t.fetches().length, 2);
});

// ---- the cache folder ----
test('prune: the oldest pictures go first until at most 4000 are left; nothing happens under that', async () => {
  const files = {};
  for (let k = 0; k < 4003; k++) files[path.join(CACHE, 'p' + k + '.png')] = { size: 1, mtime: 10000 - k }; // p4002 is the oldest
  const t = world({ files });
  await t.a.pruneIconCache();
  const gone = t.log.filter((l) => l[0] === 'unlink').map((l) => path.basename(l[1]));
  assert.deepEqual(gone, ['p4002.png', 'p4001.png', 'p4000.png']);
  const small = world({ files: { [path.join(CACHE, 'a.png')]: 1, [path.join(CACHE, 'b.png')]: 1 } });
  await small.a.pruneIconCache();
  assert.deepEqual(small.log, []);
});

test('prune: the rest of the main process gets turns while 4,000 pictures are looked at', async () => {
  const files = {};
  for (let k = 0; k < 4000; k++) files[path.join(CACHE, 'p' + k + '.png')] = { size: 1, mtime: k };
  const t = world({ files });
  let turns = 0, running = true;
  const tick = () => { turns++; if (running) setImmediate(tick); };
  setImmediate(tick);
  await t.a.pruneIconCache();
  running = false;
  assert.ok(turns >= 10, 'only ' + turns + ' turns for the rest of the program');
  assert.deepEqual(t.log, []); // 4000 pictures fit
});

test('prune: a limit can be given; zero clears the folder; a missing folder is fine', async () => {
  const files = {};
  for (let k = 0; k < 5; k++) files[path.join(CACHE, 'p' + k + '.png')] = { size: 1, mtime: k };
  const t = world({ files }); await t.a.pruneIconCache(2);
  assert.deepEqual(t.log.filter((l) => l[0] === 'unlink').map((l) => path.basename(l[1])), ['p0.png', 'p1.png', 'p2.png']);
  const all = world({ files }); await all.a.pruneIconCache(0);
  assert.equal(all.log.filter((l) => l[0] === 'unlink').length, 5);
  const exact = world({ files }); await exact.a.pruneIconCache(5);
  assert.deepEqual(exact.log, []);
  const roomy = world({ files }); await roomy.a.pruneIconCache(6); // more room than pictures: nothing goes
  assert.deepEqual(roomy.log, []);
  await assert.doesNotReject(world().a.pruneIconCache());
});

test('with no timer handed in, the lock on a picture is let go by the real clock', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fetches = [];
  const a = createAssets({ fs: { readFileSync() { throw new Error('none'); }, mkdirSync() {}, writeFileSync() {} }, path, crypto, userDir: () => USER, appDir: APP, version: '1', fetch: async (u) => { fetches.push(u); return { ok: false }; } });
  await a.serveIcon({ url: iconUrl(TARGET) });
  assert.equal(fetches.length, 5);
  await a.serveIcon({ url: iconUrl(TARGET) });
  assert.equal(fetches.length, 5);
  t.mock.timers.tick(999);
  await a.serveIcon({ url: iconUrl(TARGET) });
  assert.equal(fetches.length, 5);
  t.mock.timers.tick(1);
  await a.serveIcon({ url: iconUrl(TARGET) });
  assert.equal(fetches.length, 10);
});
