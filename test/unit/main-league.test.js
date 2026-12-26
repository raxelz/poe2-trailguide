// main/league.js: following the current league, keeping a picked one, and the league of the poe.ninja builds link.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createLeague } = require('../../main/league.js');

const world = (settings, ids = ['Current', 'HC Current', 'Standard']) => {
  const w = { settings, saved: 0 };
  w.league = createLeague({ ninja: { get: async () => (ids ? { ok: true, data: ids.map((id) => ({ id })) } : { ok: false }) }, settings: () => w.settings, save: () => w.saved++ });
  return w;
};

test('nothing picked: the current league is taken and saved', async () => {
  for (const league of ['', 'Standard', 'Ended']) {
    const w = world({ league });
    assert.equal((await w.league.follow()).league, 'Current');
    assert.equal(w.settings.league, 'Current');
    assert.equal(w.saved, 1);
  }
});

test('a picked league stays, until it is no longer listed', async () => {
  const w = world({ league: 'Standard', leaguePinned: true });
  assert.equal((await w.league.follow()).league, 'Standard');
  assert.equal(w.saved, 0);
  assert.equal((await world({ league: 'Ended', leaguePinned: true }).league.follow()).league, 'Current');
});

test('no list (offline): the saved league is left alone', async () => {
  const w = world({ league: 'Mine' }, null);
  assert.equal((await w.league.follow()).league, 'Mine');
  assert.equal(w.saved, 0);
  assert.equal(await w.league.buildsSlug(), 'mine');
  assert.equal(await world({ league: '' }, null).league.buildsSlug(), 'standard');
});

test('builds link: never Standard, and HC goes at the end', async () => {
  assert.equal(await world({ league: '' }).league.buildsSlug(), 'current');
  assert.equal(await world({ league: 'Standard', leaguePinned: true }).league.buildsSlug(), 'current');
  assert.equal(await world({ league: 'HC Current', leaguePinned: true }).league.buildsSlug(), 'currenthc');
});
