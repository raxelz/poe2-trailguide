// main/update.js: which version is newer, what a release turns into, and the check / install flow, with a fake GitHub, updater and page.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createUpdates, releaseInfo, verNum, newer } = require('../../main/update.js');

test('verNum: the first three numbers, with or without a leading v; anything else is 0', () => {
  assert.deepEqual(verNum('v0.16.54'), [0, 16, 54]);
  assert.deepEqual(verNum('V1.2.3'), [1, 2, 3]);
  assert.deepEqual(verNum('0.16.54-beta'), [0, 16, 54]);
  assert.deepEqual(verNum('1.2.3.4'), [1, 2, 3]); // a fourth part is ignored
  assert.deepEqual(verNum('1.x.3'), [1, 0, 3]);
  assert.deepEqual(verNum('1.2-3'), [1, 2, 3]); // a dash separates too
  assert.deepEqual(verNum('1.2'), [1, 2]);
  for (const nothing of ['', undefined, null]) assert.deepEqual(verNum(nothing), [0]);
  assert.deepEqual(verNum(12), [12]);
});

test('newer: compared part by part, so 0.9.0 is older than 0.16.0 and equal is not newer', () => {
  const yes = [['0.16.55', '0.16.54'], ['0.17.0', '0.16.99'], ['1.0.0', '0.99.99'], ['v0.16.55', '0.16.54'], ['0.16.10', '0.16.9']];
  for (const [a, b] of yes) assert.equal(newer(a, b), true, a + ' > ' + b);
  const no = [['0.16.54', '0.17.0'], ['0.16.99', '1.0.0'], ['1.2.9', '1.3.0'], ['0.16.54', '0.16.54'], ['0.16.53', '0.16.54'], ['0.9.0', '0.16.0'], ['v0.16.54', '0.16.54'], ['', '0.1.0'], [undefined, '1.0.0'], ['0.16.54-beta', '0.16.54'], ['0.16.54.9', '0.16.54'], ['0.16', '0.16.0']];
  for (const [a, b] of no) assert.equal(newer(a, b), false, a + ' > ' + b);
});

const rel = (extra = {}) => ({
  tag_name: 'v0.16.55', name: 'Release 55', body: 'notes', html_url: 'https://github.com/o/r/releases/tag/v0.16.55',
  assets: [{ name: 'notes.txt', browser_download_url: 'https://x/notes' }, { name: 'App-Win64.ZIP', browser_download_url: 'https://x/zip', size: 90 }, { name: 'patch-42.zip', browser_download_url: 'https://x/patch', size: 7, digest: 'sha256:abc' }],
  ...extra,
});
const own = () => '/app', notOwn = () => null, patchName = () => 'patch-42.zip';

test('releaseInfo: the version without its v, the notes cut at 4000 characters, and the zip as the download', () => {
  const i = releaseInfo(rel({ body: 'n'.repeat(5000) }), { version: '0.16.54', ownFiles: notOwn, patchName });
  assert.equal(i.version, '0.16.55');
  assert.equal(i.name, 'Release 55');
  assert.equal(i.notes.length, 4000);
  assert.equal(i.page, 'https://github.com/o/r/releases/tag/v0.16.55');
  assert.equal(i.download, 'https://x/zip'); // the win64 zip, not the first asset
  assert.equal(i.size, 90);
  assert.equal(i.patch, null);
  assert.equal(i.current, '0.16.54');
});

test('releaseInfo: the download is the asset that ends in win64.zip, not one that merely contains it or ends in another zip', () => {
  const pick = (names) => releaseInfo(rel({ assets: names.map((name) => ({ name, browser_download_url: 'https://x/' + name })) }), { version: '1', ownFiles: notOwn, patchName }).download;
  assert.equal(pick(['App-win64.zip.sig', 'App-win64.zip']), 'https://x/App-win64.zip');
  assert.equal(pick(['source.zip', 'App-WIN64.zip']), 'https://x/App-WIN64.zip');
});

test('releaseInfo: with no zip the first asset is the download; with no assets the release page is', () => {
  const none = (assets) => releaseInfo(rel({ assets }), { version: '1', ownFiles: notOwn, patchName });
  assert.equal(none([{ name: 'a.exe', browser_download_url: 'https://x/a', size: 3 }, { name: 'b.exe', browser_download_url: 'https://x/b' }]).download, 'https://x/a');
  assert.equal(none([{ name: 'a.exe', browser_download_url: 'https://x/a', size: 3 }]).size, 3);
  for (const assets of [[], undefined, null]) { const i = none(assets); assert.equal(i.download, 'https://github.com/o/r/releases/tag/v0.16.55'); assert.equal(i.size, 0); }
});

test('releaseInfo: missing pieces become empty ones (no tag, name, body)', () => {
  const i = releaseInfo({}, { version: '1', ownFiles: notOwn, patchName });
  assert.deepEqual(i, { version: '', name: undefined, notes: '', page: undefined, download: undefined, size: 0, patch: null, current: '1' });
  assert.equal(releaseInfo({ tag_name: 'v2.0.0' }, { version: '1', ownFiles: notOwn, patchName }).name, 'v2.0.0'); // the tag stands in for the name
  assert.equal(releaseInfo({ tag_name: 'V2.0.0' }, { version: '1', ownFiles: notOwn, patchName }).version, '2.0.0');
});

test('releaseInfo: the small patch is offered only when the app can update itself, and only for this Electron\'s patch file', () => {
  assert.deepEqual(releaseInfo(rel(), { version: '1', ownFiles: own, patchName }).patch, { url: 'https://x/patch', digest: 'sha256:abc' });
  assert.equal(releaseInfo(rel(), { version: '1', ownFiles: own, patchName }).size, 7); // the patch's size, since that is what is downloaded
  assert.equal(releaseInfo(rel(), { version: '1', ownFiles: notOwn, patchName }).patch, null);
  assert.equal(releaseInfo(rel(), { version: '1', ownFiles: own, patchName: () => 'patch-41.zip' }).patch, null);
  const noDigest = rel({ assets: [{ name: 'patch-42.zip', browser_download_url: 'https://x/p' }] });
  assert.deepEqual(releaseInfo(noDigest, { version: '1', ownFiles: own, patchName }).patch, { url: 'https://x/p', digest: '' });
});

test('releaseInfo: the patch name is not asked for when the app cannot update itself, nor when there are no assets', () => {
  let asked = 0;
  releaseInfo(rel(), { version: '1', ownFiles: notOwn, patchName: () => { asked++; return 'x'; } });
  releaseInfo(rel({ assets: [] }), { version: '1', ownFiles: own, patchName: () => { asked++; return 'x'; } });
  assert.equal(asked, 0);
});

// A world: GitHub answers from a queue, and everything the module does is written to a log
function world({ answers = [{ release: rel() }], version = '0.16.54', ownFiles = own, skip = '', installImpl, hasPage = true } = {}) {
  const log = [], timers = [];
  let i = 0;
  const w = {
    log, timers,
    fetch: async (url, opts) => {
      log.push(['fetch', url, opts]);
      const a = answers[Math.min(i++, answers.length - 1)];
      if (a.throws) throw new Error(a.throws);
      return { ok: a.status === undefined, status: a.status, json: async () => a.release };
    },
    updater: { patchName: (e) => `patch-${e}.zip`, install: async (o) => { log.push(['install', o.appDir, o.url, o.digest, o.version]); if (installImpl) await installImpl(o); } },
    settings: { skip },
  };
  w.u = createUpdates({
    repo: 'o/r', version, fetch: w.fetch, updater: w.updater, ownFiles, electronVersion: '42',
    skipVersion: () => w.settings.skip,
    send: (t, d) => { if (hasPage) log.push(['send', t, d]); },
    announce: (u) => log.push(['announce', u.version]),
    relaunch: () => log.push(['relaunch']),
    later: (fn, ms) => { log.push(['later', ms]); timers.push(fn); },
  });
  return w;
}

test('check: asks GitHub for the latest release of the repo, with a user agent naming this version', async () => {
  const w = world();
  await w.u.check(false);
  assert.deepEqual(w.log[0], ['fetch', 'https://api.github.com/repos/o/r/releases/latest', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PoE2-Trailguide/0.16.54' } }]);
});

test('check: a newer release is kept, sent to the page and announced; the answer carries it', async () => {
  const w = world();
  const r = await w.u.check(false);
  assert.equal(r.ok, true);
  assert.equal(r.current, '0.16.54');
  assert.equal(r.update.version, '0.16.55');
  assert.deepEqual(w.log.slice(1).map((l) => l[0]), ['send', 'announce']);
  assert.deepEqual(w.log[1], ['send', 'update', { ...r.update, skipped: false }]);
  assert.deepEqual(w.log[2], ['announce', '0.16.55']);
  assert.equal(w.u.current(), r.update);
});

test('check: the same or an older release means no update: null is sent, nothing is announced, and a kept update is dropped', async () => {
  for (const tag of ['v0.16.54', 'v0.16.53', 'v0.9.0']) {
    const w = world({ answers: [{ release: rel() }, { release: rel({ tag_name: tag }) }] });
    await w.u.check(false);
    assert.notEqual(w.u.current(), null);
    w.log.length = 0;
    const r = await w.u.check(false);
    assert.deepEqual(r, { ok: true, update: null, current: '0.16.54' });
    assert.deepEqual(w.log.map((l) => l[0]), ['fetch', 'send']);
    assert.deepEqual(w.log[1], ['send', 'update', null]);
    assert.equal(w.u.current(), null);
    assert.equal(w.u.get(), null);
  }
});

test('check: a skipped version is marked skipped on an automatic check, but not when the person asked', async () => {
  const w = world({ skip: '0.16.55' });
  assert.equal((await w.u.check(false)).update.version, '0.16.55');
  assert.equal(w.log.find((l) => l[0] === 'send')[2].skipped, true);
  w.log.length = 0;
  await w.u.check(true);
  assert.equal(w.log.find((l) => l[0] === 'send')[2].skipped, false);
  // another version skipped: not marked
  w.settings.skip = '0.16.50'; w.log.length = 0;
  await w.u.check(false);
  assert.equal(w.log.find((l) => l[0] === 'send')[2].skipped, false);
  // the skip is read at the time of the check, so a choice made since counts
  w.settings.skip = '0.16.55'; w.log.length = 0;
  await w.u.check(false);
  assert.equal(w.log.find((l) => l[0] === 'send')[2].skipped, true);
});

test('check: failures come back as an error, never thrown: HTTP status, no network, an answer that is not JSON, an empty answer', async () => {
  const cases = [
    [{ status: 403 }, 'GitHub HTTP 403'],
    [{ status: 500 }, 'GitHub HTTP 500'],
    [{ throws: 'offline' }, 'offline'],
    [{ release: null }, "Cannot read properties of null (reading 'assets')"],
  ];
  for (const [answer, error] of cases) {
    const w = world({ answers: [answer] });
    assert.deepEqual(await w.u.check(false), { ok: false, error, current: '0.16.54' });
    assert.equal(w.log.filter((l) => l[0] === 'send').length, 0); // the page is not told
  }
  const bad = world();
  bad.fetch = async () => ({ ok: true, json: async () => { throw new SyntaxError('Unexpected token'); } });
  const u = createUpdates({ repo: 'o/r', version: '1', fetch: bad.fetch, updater: bad.updater, ownFiles: notOwn, electronVersion: '42' });
  assert.deepEqual(await u.check(false), { ok: false, error: 'Unexpected token', current: '1' });
});

test('check: a failed check keeps the update found before', async () => {
  const w = world({ answers: [{ release: rel() }, { status: 502 }] });
  await w.u.check(false);
  assert.equal((await w.u.check(false)).ok, false);
  assert.equal(w.u.current().version, '0.16.55');
});

test('check: with no page open the update is still kept and announced', async () => {
  const w = world({ hasPage: false });
  const r = await w.u.check(false);
  assert.equal(r.update.version, '0.16.55');
  assert.deepEqual(w.log.map((l) => l[0]), ['fetch', 'announce']);
});

test('check: a patch is offered only to an app that can update itself, using this Electron\'s patch name', async () => {
  const asked = [];
  const w = world();
  w.updater.patchName = (e) => { asked.push(e); return 'patch-' + e + '.zip'; };
  assert.deepEqual((await w.u.check(false)).update.patch, { url: 'https://x/patch', digest: 'sha256:abc' });
  assert.ok(asked.length > 0 && asked.every((e) => e === '42')); // always this Electron's version
  const src = world({ ownFiles: notOwn });
  assert.equal((await src.u.check(false)).update.patch, null);
});

test('get: the kept update, marked skipped by what the person has chosen since; null when there is none', async () => {
  const w = world();
  assert.equal(w.u.get(), null);
  assert.equal(w.u.current(), null);
  await w.u.check(false);
  assert.equal(w.u.get().skipped, false);
  w.settings.skip = '0.16.55';
  assert.equal(w.u.get().skipped, true);
  assert.equal(w.u.get().version, '0.16.55');
  w.settings.skip = '0.16.1';
  assert.equal(w.u.get().skipped, false);
});

test('pageUrl: the release page of the update found, else the latest-release page of the repo', async () => {
  const w = world();
  assert.equal(w.u.pageUrl(), 'https://github.com/o/r/releases/latest');
  await w.u.check(false);
  assert.equal(w.u.pageUrl(), 'https://github.com/o/r/releases/tag/v0.16.55');
});

test('install: with no update, or one without a patch, there is nothing to install and nothing is touched', async () => {
  const w = world();
  assert.deepEqual(await w.u.install(), { ok: false, error: 'nothing to install' });
  const src = world({ ownFiles: notOwn });
  await src.u.check(false);
  assert.deepEqual(await src.u.install(), { ok: false, error: 'nothing to install' });
  assert.equal(src.log.some((l) => l[0] === 'install'), false);
});

test('install: hands the updater the app folder, the patch, its digest and the version, then restarts after 300 ms (not before)', async () => {
  const w = world();
  await w.u.check(false);
  w.log.length = 0;
  assert.deepEqual(await w.u.install(), { ok: true });
  assert.deepEqual(w.log, [['install', '/app', 'https://x/patch', 'sha256:abc', '0.16.55'], ['later', 300]]);
  assert.equal(w.log.some((l) => l[0] === 'relaunch'), false); // the page gets its answer first
  w.timers[0]();
  assert.deepEqual(w.log.at(-1), ['relaunch']);
});

test('install: the updater\'s progress goes to the page, and its downloads go through fetch with only the address', async () => {
  const w = world({ installImpl: async (o) => { o.progress({ pct: 10 }); o.progress({ pct: 90 }); await o.fetch('https://x/patch', 'ignored'); } });
  await w.u.check(false);
  w.log.length = 0;
  await w.u.install();
  assert.deepEqual(w.log.filter((l) => l[0] === 'send'), [['send', 'update-progress', { pct: 10 }], ['send', 'update-progress', { pct: 90 }]]);
  assert.deepEqual(w.log.find((l) => l[0] === 'fetch'), ['fetch', 'https://x/patch', undefined]);
});

test('install: a failure is answered with its message, logged, and does not restart; a second try is allowed', async () => {
  let fail = true;
  const w = world({ installImpl: async () => { if (fail) throw new Error('disk full'); } });
  await w.u.check(false);
  w.log.length = 0;
  const errors = [], orig = console.error; console.error = (...a) => errors.push(a);
  try { assert.deepEqual(await w.u.install(), { ok: false, error: 'disk full' }); } finally { console.error = orig; }
  assert.equal(errors.length, 1);
  assert.equal(errors[0][0], 'Update failed:');
  assert.equal(w.log.some((l) => l[0] === 'later'), false);
  fail = false;
  assert.deepEqual(await w.u.install(), { ok: true });
});

test('install: while one is running a second one is refused', async () => {
  let release;
  const w = world({ installImpl: () => new Promise((r) => { release = r; }) });
  await w.u.check(false);
  const first = w.u.install();
  assert.deepEqual(await w.u.install(), { ok: false, error: 'nothing to install' });
  release();
  assert.deepEqual(await first, { ok: true });
  assert.equal(w.log.filter((l) => l[0] === 'install').length, 1);
});

test('install: after the app restarts into a newer release the old check result is gone, so a later no-update check clears it', async () => {
  const w = world({ answers: [{ release: rel() }, { release: rel({ tag_name: 'v0.16.54' }) }] });
  await w.u.check(false);
  await w.u.check(false);
  assert.deepEqual(await w.u.install(), { ok: false, error: 'nothing to install' });
});

test('the clock defaults: relaunch uses setTimeout when no timer is handed in', async () => {
  const w = world();
  const real = createUpdates({ repo: 'o/r', version: '0.16.54', fetch: w.fetch, updater: w.updater, ownFiles: own, electronVersion: '42', relaunch: () => w.log.push(['relaunch']) });
  await real.check(false);
  await real.install();
  assert.equal(w.log.some((l) => l[0] === 'relaunch'), false);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(w.log.some((l) => l[0] === 'relaunch'), true);
});

test('only the repo, version, fetch, updater, ownFiles and electron version are needed: no page, no skip choice, no tray, no restart', async () => {
  const w = world();
  const u = createUpdates({ repo: 'o/r', version: '0.16.54', fetch: w.fetch, updater: w.updater, ownFiles: own, electronVersion: '42', later: (fn) => fn() });
  const r = await u.check(false);
  assert.equal(r.ok, true);
  assert.equal(u.get().skipped, false);
  assert.deepEqual(await u.install(), { ok: true });
});
