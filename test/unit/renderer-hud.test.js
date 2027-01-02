// The on-screen layer's widgets (features/hud/model.js) and what the overlay's page sends it (features/hud/hud.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (...p) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'hud', ...p)).href);

test('the clock: the map\'s time keeps counting from the snapshot while it runs, the deaths and the Depths time are beside it', async () => {
  const { widgetHtml, fmt } = await load('model.js');
  const snap = { at: 1000, map: { name: 'Cenotes', ms: 61000, running: true, pace: 'late', deaths: 2, dep: { ms: 30000, n: 2, in: true }, done: false } };
  const html = widgetHtml('clock', snap, 4000); // three seconds later
  assert.match(html, /class="clk late">⏱ 1:04</);
  assert.match(html, /💀 2/);
  assert.match(html, /Depths 0:33 ×2/); // the Depths clock runs as well, while you are in one
  const still = widgetHtml('clock', { ...snap, map: { ...snap.map, running: false, dep: { ms: 30000, n: 1, in: false } } }, 99999);
  assert.match(still, /⏱ 1:01/); assert.match(still, /Depths 0:30</); assert.doesNotMatch(still, /×/);
  assert.equal(fmt(3725000), '1:02:05');
  assert.match(widgetHtml('clock', { at: 0, map: { ...snap.map, running: false, done: true, result: 'fail' } }, 0), /✗ Failed/);
});

test('the map, the stats and the Trial widgets say what they should, and nothing when there is nothing', async () => {
  const { widgetHtml } = await load('model.js');
  const snap = { at: 0, map: { name: 'A <b>', tier: 'Tier 15', xp: { pct: 85, cls: 'warn' }, ms: 0, running: false }, stats: { n: 1, avg: 90000, dead: 0.25 }, trial: { title: 'Trial of the Sekhemas', state: 'Boss defeated', keys: [{ kind: 'Gold', n: 2 }, { kind: 'Silver', n: 0 }], crystals: 2 } };
  assert.match(widgetHtml('map', snap, 0), /A &lt;b&gt;.*T15.*class="xp warn">XP 85%/); // names are escaped
  assert.match(widgetHtml('stats', snap, 0), /1 map<.*avg 1:30.*💀 0.3</);
  const t = widgetHtml('trial', snap, 0);
  assert.match(t, /Sekhemas.*Boss defeated/); assert.match(t, /key gold">🗝 2/); assert.match(t, /key silver none">🗝 0/); assert.match(t, /💎 2</);
  for (const id of ['clock', 'map', 'stats', 'trial']) assert.equal(widgetHtml(id, { at: 0, map: null, stats: null, trial: null }, 0), '', id + ' has nothing to say');
  assert.equal(widgetHtml('stats', { at: 0, stats: { n: 0 } }, 0), '');
  assert.equal(widgetHtml('clock', null, 0), '');
});

test('placing: a widget moves by the pixels it was dragged, stays on the screen, and the wheel makes it bigger or smaller within limits', async () => {
  const { placeStyle, moved, scaled } = await load('model.js');
  assert.equal(placeStyle({ x: 0.5, y: 0.25, s: 1.5 }), 'left:50.000vw;top:25.000vh;transform:scale(1.5)');
  assert.deepEqual(moved({ on: true, x: 0.5, y: 0.5, s: 1 }, 192, -108, 1920, 1080), { on: true, x: 0.6, y: 0.4, s: 1 });
  assert.deepEqual(moved({ x: 0.1, y: 0.1, s: 1 }, -1000, 5000, 1920, 1080), { x: 0, y: 0.98, s: 1 });
  assert.equal(scaled({ s: 1 }, -100).s, 1.1);
  assert.equal(scaled({ s: 1 }, 100).s, 0.91);
  assert.equal(scaled({ s: 3 }, -100).s, 3); assert.equal(scaled({ s: 0.5 }, 100).s, 0.5);
});

function peersFor(over = {}) {
  const run = { id: 'MapA', name: 'Cenotes', level: 79, since: 5, deaths: 1, dep: 70000, depN: 2, inDep: 0, done: false, result: '' };
  return {
    MapRun: { run, plain: () => true, off: () => 1, ms: () => 61000, paceClass: () => 'late', depOf: (r) => r.dep, stats: () => ({ n: 4, total: 2400000, dead: 2 }) },
    Campaign: { flat: [1], mapNow: () => ({ id: 'MapA', name: 'Digsite', level: 80 }), campaignDone: () => true },
    Xp: { manual: {}, char: { level: 82 }, mult: () => 0.9, color: () => 'warn' },
    Trial: { on: false, chaos: null, keys: {}, bossDown: false, crystals: 0, held: (k) => ({ Gold: 2, Silver: 0 })[k] },
    Chars: { live: () => true },
    ...over,
  };
}
async function hudFor(peers, api = {}) { globalThis.document = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {} }; globalThis.localStorage = { getItem: () => null, setItem() {} }; const { createHud } = await load('hud.js'); return createHud({ api, clock: { now: () => 5000 }, peers }); }

test('the snapshot: the map in progress, with its tier from the log level, its XP, its Depths and today\'s maps', async () => {
  const s = (await hudFor(peersFor())).snapshot();
  assert.equal(s.at, 5000);
  assert.deepEqual(s.map, { name: 'Cenotes', tier: 'Tier 15', xp: { pct: 90, cls: 'warn' }, ms: 61000, running: true, pace: 'late', deaths: 1, dep: { ms: 70000, n: 2, in: false }, done: false, result: '' });
  assert.deepEqual(s.stats, { n: 4, avg: 600000, dead: 0.5 });
  assert.equal(s.trial, null);
});

test('the snapshot: no map card while you are not in a map, and no stats before the campaign is done', async () => {
  const hideout = (await hudFor(peersFor({ Campaign: { flat: [1], mapNow: () => null, campaignDone: () => true } }))).snapshot();
  assert.equal(hideout.map, null); assert.ok(hideout.stats);
  const campaign = (await hudFor(peersFor({ Campaign: { flat: [1], mapNow: () => null, campaignDone: () => false } }))).snapshot();
  assert.equal(campaign.map, null); assert.equal(campaign.stats, null);
});

test('the snapshot: the Trial of the Sekhemas with its keys, and the Trial of Chaos with how far you are; nothing for a character that is not live', async () => {
  const sek = (await hudFor(peersFor({ Trial: { on: true, chaos: null, keys: { Silver: 1, Gold: 3 }, bossDown: true, crystals: 1, held: (k) => ({ Gold: 2, Silver: 0 })[k] } }))).snapshot().trial;
  assert.deepEqual(sek, { title: 'Trial of the Sekhemas', state: 'Boss defeated', keys: [{ kind: 'Gold', n: 2 }, { kind: 'Silver', n: 0 }], crystals: 1 });
  const chaos = (await hudFor(peersFor({ Trial: { on: false, chaos: { stage: 'half', won: false }, keys: {}, held: () => 0 } }))).snapshot().trial;
  assert.deepEqual(chaos, { title: 'Trial of Chaos', state: 'Halfway', keys: [], crystals: 0 });
  const dead = (await hudFor(peersFor({ Trial: { on: true, chaos: null, keys: {}, held: () => 0 }, Chars: { live: () => false } }))).snapshot().trial;
  assert.equal(dead, null);
});

test('it sends a snapshot only while the layer is on, and the Settings switch follows the status it is told', async () => {
  const sent = [];
  const H = await hudFor(peersFor(), { hudPush: (s) => sent.push(s) });
  H.push(); assert.equal(sent.length, 0);
  H.status({ on: true, edit: false }); // (the page is not there: the switch and button are skipped)
  assert.equal(sent.length, 1); assert.equal(H.on, true);
  H.status({ on: false, edit: true });
  H.push(); assert.equal(sent.length, 1); assert.equal(H.edit, true);
});

test('a map that starts while the layer is on folds the panel to its icon, once; the map already going when the layer turned on does not', async () => {
  const folded = [];
  const peers = peersFor();
  const first = peers.MapRun.run;
  const H = await hudFor(peers, { hudPush() {}, collapse: (...a) => folded.push(a) });
  H.on = true;
  H.push(); assert.equal(folded.length, 0, 'the map that is going when it turns on is not a start');
  H.push(); assert.equal(folded.length, 0);
  peers.Campaign.mapNow = () => null; H.push(); // the hideout
  peers.Campaign.mapNow = () => ({ id: 'MapA', name: 'Digsite', level: 80 }); H.push();
  assert.equal(folded.length, 0, 'back into the same map is not a new one');
  peers.MapRun.run = { ...first, id: 'MapB' }; H.push();
  assert.deepEqual(folded, [[true, 'orb']], 'a new map folds the panel');
  H.push(); assert.equal(folded.length, 1, 'once');
  H.edit = true; peers.MapRun.run = { ...first, id: 'MapC' }; H.push();
  assert.equal(folded.length, 1, 'not while the widgets are being arranged');
  H.edit = false; H.on = false; H.push(); H.on = true; peers.MapRun.run = { ...first, id: 'MapD' }; H.push();
  assert.equal(folded.length, 1, 'a map that began while the layer was off is not a start either');
});

test('turning the layer on folds the panel to the top-left icon, but not when it was already on at start, and not with the switch off', async () => {
  const folded = [];
  const H = await hudFor(peersFor(), { hudPush() {}, collapse: (...a) => folded.push(a) });
  H.status({ on: true, edit: false }); // the first status is how it was at the start
  assert.deepEqual(folded, []);
  H.status({ on: false, edit: false }); H.status({ on: true, edit: false });
  assert.deepEqual(folded, [[true, 'orb', true]]);
  H.status({ on: true, edit: true }); assert.equal(folded.length, 1, 'arranging is not turning on');
  const Q = await hudFor(peersFor(), { hudPush() {}, collapse: (...a) => folded.push(a) });
  globalThis.localStorage = { getItem: (k) => (k === 'hudCollapse' ? 'false' : null), setItem() {} };
  Q.status({ on: false, edit: false }); Q.status({ on: true, edit: false });
  assert.equal(folded.length, 1, 'with the switch off nothing folds');
});
