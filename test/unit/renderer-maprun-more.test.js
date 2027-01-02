// The Mapping tab's Maps list: it shows the newest 25 runs, and a button adds 50 older ones until the whole history is there.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

async function make() {
  // a page that is not there: the little that the factory touches while it is made
  const el = () => new Proxy(function () {}, { get: (_, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : () => el()), set: () => true, apply: () => el() });
  globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el(), getElementById: () => el(), createElement: () => el(), hidden: false };
  globalThis.window = { addEventListener() {} };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const { createMapRun } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'maprun', 'maprun.js')).href);
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0; // the Mapping tab's clock starts when it is made: not here, or the test would never end
  try { return createMapRun({ clock: { now: () => 0 }, peers: {} }); } finally { globalThis.setInterval = realSetInterval; }
}

test('the button is there only when runs are not shown, says how many are left, and adds 50 at a time', async () => {
  const MapRun = await make();
  assert.equal(MapRun.limit('all'), 25);
  assert.equal(MapRun.moreBtn(25), ''); // all of them are shown
  assert.match(MapRun.moreBtn(26), /Show 1 more <small>\(1 not shown\)<\/small>/);
  assert.match(MapRun.moreBtn(248), /Show 50 more <small>\(223 not shown\)<\/small>/);
  MapRun.shown += 50; // what pressing it does
  assert.equal(MapRun.limit('all'), 75);
  assert.match(MapRun.moreBtn(248), /\(173 not shown\)/);
  MapRun.shown = 225;
  assert.match(MapRun.moreBtn(248), /Show 23 more <small>\(23 not shown\)/); // the last step is smaller
  MapRun.shown = 275;
  assert.equal(MapRun.moreBtn(248), '');
});

test('another range starts again at 25', async () => {
  const MapRun = await make();
  MapRun.limit('all'); MapRun.shown = 125;
  assert.equal(MapRun.limit('all'), 125); // the same range keeps what was opened
  assert.equal(MapRun.limit('today'), 25);
  assert.equal(MapRun.limit('all'), 25);
});

const group = (name, n, total, best, dead, w, m) => ({ id: 'Map' + name, name, n, total, best, dead, w, m });
const GROUPS = [group('Bog', 4, 4 * 600000, 500000, 2, 1, 2), group('Arid Plains', 7, 7 * 900000, 400000, 0, 0, 0), group('Crypt', 2, 2 * 300000, Infinity, 5, 2, 2), group('Dunes', 4, 4 * 800000, 700000, 2, 0, 1)];
const names = (gs) => gs.map((g) => g.name).join(', ');

test('By map: each heading sorts, starting with the best first; a second click turns it around; what cannot be compared goes last', async () => {
  const MapRun = await make();
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Bog, Arid Plains, Crypt, Dunes'); // no choice: as it came
  MapRun.sort = { k: 'name', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Arid Plains, Bog, Crypt, Dunes'); // A to Z
  MapRun.sort = { k: 'name', rev: true };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Dunes, Crypt, Bog, Arid Plains');
  MapRun.sort = { k: 'runs', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Arid Plains, Bog, Dunes, Crypt'); // most first; equal runs by name
  MapRun.sort = { k: 'avg', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Crypt, Bog, Dunes, Arid Plains'); // fastest average first
  MapRun.sort = { k: 'best', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Arid Plains, Bog, Dunes, Crypt'); // Crypt has no best time (every run under 30 seconds): last
  MapRun.sort = { k: 'best', rev: true };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Dunes, Bog, Arid Plains, Crypt'); // slowest first, and still last
  MapRun.sort = { k: 'dead', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Arid Plains, Bog, Dunes, Crypt'); // fewest deaths a map
  MapRun.sort = { k: 'deadAll', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Crypt, Bog, Dunes, Arid Plains'); // most deaths in all
  MapRun.sort = { k: 'win', rev: false };
  assert.equal(names(MapRun.sortGroups(GROUPS)), 'Crypt, Bog, Dunes, Arid Plains'); // best success first; nothing marked (Arid Plains) last
  assert.equal(GROUPS[0].name, 'Bog'); // the list it was given is not changed
});

test('By map: a second click on the same heading reverses it, another heading starts again', async () => {
  const MapRun = await make();
  assert.deepEqual(MapRun.nextSort('runs'), { k: 'runs', rev: false });
  MapRun.sort = MapRun.nextSort('runs');
  assert.deepEqual(MapRun.nextSort('runs'), { k: 'runs', rev: true });
  MapRun.sort = MapRun.nextSort('runs');
  assert.deepEqual(MapRun.nextSort('runs'), { k: 'runs', rev: false });
  assert.deepEqual(MapRun.nextSort('name'), { k: 'name', rev: false });
});

test('By map: the headings can be clicked and show the way it is sorted; in the Liked and Disliked lists they cannot', async () => {
  const MapRun = await make();
  const live = MapRun.byHead(true);
  for (const k of ['name', 'runs', 'avg', 'best', 'dead', 'deadAll', 'win']) assert.ok(live.includes('data-mhsort="' + k + '"'), k);
  assert.ok(!live.includes('srt')); // nothing chosen: no arrow
  MapRun.sort = { k: 'avg', rev: false };
  assert.match(MapRun.byHead(true), /⏱ Avg<i class="srt">▲<\/i> \/ <b data-mhsort="best">Best<\/b>/); // fastest first is ascending
  MapRun.sort = { k: 'runs', rev: false };
  assert.match(MapRun.byHead(true), /Runs<i class="srt">▼<\/i>/); // most first is descending
  MapRun.sort = { k: 'runs', rev: true };
  assert.match(MapRun.byHead(true), /Runs<i class="srt">▲<\/i>/);
  assert.ok(!MapRun.byHead(false).includes('data-mhsort') && !MapRun.byHead(false).includes('srt'));
});

test('tier filter: a run\'s tier is its level minus 64, and what has no tier (the Trial of Chaos) is tier 0', async () => {
  const MapRun = await make();
  assert.equal(MapRun.tierNo({ level: 65 }), 1);
  assert.equal(MapRun.tierNo({ level: 71 }), 7);
  assert.equal(MapRun.tierNo({ level: 80 }), 16);
  assert.equal(MapRun.tierNo({ level: 0 }), 0);
  assert.equal(MapRun.tierNo({ level: 81 }), 0);
  assert.equal(MapRun.tierMatch({ level: 71 }, ''), true); // no filter
  assert.equal(MapRun.tierMatch({ level: 71 }, '7'), true);
  assert.equal(MapRun.tierMatch({ level: 72 }, '7'), false);
  assert.equal(MapRun.tierMatch({ level: 0 }, '0'), true);
});

test('tier filter: the numbers and the lists are made from the runs of that tier only', async () => {
  const MapRun = await make();
  const run = (id, level, at) => ({ id, name: id, level, spent: 600000, deaths: 0, done: false, result: '', at, ex: false });
  MapRun.hist = [run('MapA', 71, 5e12), run('MapB', 72, 4e12), run('MapA', 71, 3e12), run('G3_10', 0, 2e12)];
  const ids = (S) => S.crows.map((h) => h.id).join(',');
  assert.equal(ids(MapRun.stats('all')), 'MapA,MapB,MapA,G3_10');
  assert.equal(ids(MapRun.stats('all', '7')), 'MapA,MapA');
  assert.equal(MapRun.stats('all', '7').n, 2);
  assert.equal(ids(MapRun.stats('all', '8')), 'MapB'); // level 72 = tier 8
  assert.equal(ids(MapRun.stats('all', '0')), 'G3_10');
  assert.equal(ids(MapRun.stats('all', '12')), '');
});

test('tier filter: the choice lists the tiers there are runs of, highest first, with how many; only the Maps and By map views have it', async () => {
  const MapRun = await make();
  MapRun.hist = [{ level: 71 }, { level: 71 }, { level: 72 }, { level: 0 }];
  const bar = MapRun.tierBar('map', '8');
  assert.match(bar, /<option value="">All tiers<\/option><option value="8" selected>T8 · 1<\/option><option value="7">T7 · 2<\/option><option value="0">No tier \(trials, battles\) · 1<\/option>/);
  assert.equal(MapRun.tierBar('tier', ''), '');
  assert.equal(MapRun.tierBar('rated', ''), '');
  assert.notEqual(MapRun.tierBar('maps', ''), '');
});
