// The Trial of Chaos (the area G3_10): what Trialmaster's lines mean for the card, and how the Mapping tab sees the trial as a run.
// The lines are the ones in a real Client.txt: "Halfway? Impressive.", "Your final trial begins!", "Your merits are not without reward; approach the Altar and receive Chaos' blessing."
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (...parts) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', ...parts)).href);
const WIN = "Your merits are not without reward; approach the Altar and receive Chaos' blessing.";

test('only G3_10 starts a trial, and the endgame level (60 and up) tells it from the Act 3 one', async () => {
  const { chaosStart } = await load('features', 'trial', 'chaos.js');
  assert.deepEqual(chaosStart('G3_10', 76), { stage: '', won: false, taken: 0, endgame: true });
  assert.equal(chaosStart('G3_10', 38).endgame, false);
  assert.equal(chaosStart('G3_10_Airlock', 38), null); // where you land when the trial ends
  assert.equal(chaosStart('Sanctum_1_Foyer_1', 22), null);
});

test('the Trialmaster says how far you are: halfway, the final trial, the win. His other lines change nothing', async () => {
  const { chaosStart, chaosSay } = await load('features', 'trial', 'chaos.js');
  const c = chaosStart('G3_10', 76);
  assert.equal(chaosSay(c, 'Your challenge awaits. Prove yourself.'), false);
  assert.equal(chaosSay(c, 'Halfway? Impressive.'), true);
  assert.equal(c.stage, 'half');
  assert.equal(chaosSay(c, 'Your final trial begins!'), true);
  assert.equal(c.stage, 'final');
  assert.equal(chaosSay(c, 'Halfway? Impressive.'), false); // he can say it again later: the stage does not go back
  assert.equal(c.stage, 'final');
  assert.equal(chaosSay(c, 'Your vanity will be your downfall...'), false); // a taunt, not the end
  assert.equal(c.won, false);
  assert.equal(chaosSay(c, WIN), true);
  assert.equal(c.won, true);
  assert.equal(chaosSay(c, WIN), false); // said once
});

test('the card says where you are and, after the win, how many Ascendancy passives you took', async () => {
  const { chaosStart, chaosSay, chaosHtml } = await load('features', 'trial', 'chaos.js');
  const c = chaosStart('G3_10', 76);
  assert.match(chaosHtml(c), /Trial ongoing/);
  assert.match(chaosHtml(c), /map card/); // the clock and the deaths are there
  assert.doesNotMatch(chaosHtml(chaosStart('G3_10', 38)), /map card/); // not in Act 3: no map card
  chaosSay(c, 'Your final trial begins!');
  assert.match(chaosHtml(c), /Final trial/);
  chaosSay(c, WIN);
  c.taken = 2;
  const html = chaosHtml(c);
  assert.match(html, /Blessing received/);
  assert.match(html, /Approach the Altar/);
  assert.match(html, /<b>2<\/b> Ascendancy passives taken/);
});

test('Trial: the state follows the area, the Trialmaster and the passives you take; the Sekhemas trial is as before', async () => {
  const { createTrial } = await load('features', 'trial', 'trial.js');
  const Trial = createTrial({ peers: {} });
  Trial.area('G3_10', '2026/12/25 01:04:45', 76);
  assert.ok(Trial.chaos);
  assert.equal(Trial.say('Somebody Else', WIN), false); // only the Trialmaster counts
  assert.equal(Trial.say('The Trialmaster', 'Your final trial begins!'), true);
  assert.equal(Trial.chaos.stage, 'final');
  Trial.ascended(); // a passive before the win: nothing taken yet
  assert.equal(Trial.chaos.taken, 0);
  Trial.say('The Trialmaster', WIN);
  Trial.ascended();
  Trial.ascended();
  assert.equal(Trial.chaos.taken, 2);
  Trial.area('G3_10_Airlock', '2026/12/25 01:30:00', 38); // the trial is over
  assert.equal(Trial.chaos, null);
  Trial.area('Sanctum_1_Foyer_1', '2026/12/25 02:00:00', 22);
  assert.equal(Trial.chaos, null);
  assert.equal(Trial.on, true);
});

test('MapRun: the endgame Trial of Chaos is a run with no tier; the Act 3 one and the maps are as before', async () => {
  // a page that is not there: the little that the factory touches while it is made
  const el = () => new Proxy(function () {}, { get: (_, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : () => el()), set: () => true, apply: () => el() });
  globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el(), getElementById: () => el(), createElement: () => el(), hidden: false };
  globalThis.window = { addEventListener() {} };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const { createMapRun } = await load('features', 'maprun', 'maprun.js');
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0; // the Mapping tab's clock starts when it is made: not here, or the test would never end
  let MapRun;
  try { MapRun = createMapRun({ clock: { now: () => 0 }, peers: {} }); } finally { globalThis.setInterval = realSetInterval; }
  const trial = MapRun.adj({ id: 'G3_10', level: 76, seed: '1' });
  assert.equal(trial.level, 0);
  assert.equal(trial.raw, 76); // XP uses what the game generated
  assert.equal(MapRun.isTrial(trial), true);
  const act3 = MapRun.adj({ id: 'G3_10', level: 38, seed: '1' });
  assert.equal(act3.level, 38);
  assert.equal(MapRun.isTrial(act3), false);
  assert.equal(MapRun.isTrial({ id: 'G3_10_Airlock', level: 0, raw: 76 }), false);
  assert.equal(MapRun.adj({ id: 'MapAlpha', level: 71 }).level, 70); // a map: one level taken off, as before
  assert.equal(MapRun.isTrial(MapRun.adj({ id: 'MapAlpha', level: 71 })), false);
  // the picture before a run's name: the game's waystone of the map's tier, the Inscribed Ultimatum for the Trial of Chaos, nothing for what is not a run
  const art = (html) => decodeURIComponent((html.match(/u=([^"]+)"/) || [])[1] || '');
  const GGG = 'https://web.poecdn.com/gen/image/'; // the pictures of the official trade site, not poe2db's other art
  const tier = (html) => (art(html).match(/EndgameMap(\d+)\.png$/) || [])[1];
  assert.equal(tier(MapRun.iconHtml('MapAlpha', 71)), '7'); // level 71 = tier 7
  assert.ok(art(MapRun.iconHtml('MapAlpha', 71)).startsWith(GGG));
  assert.equal(tier(MapRun.iconHtml('MapAlpha', 80)), '16');
  assert.equal(tier(MapRun.iconHtml('MapAlpha', 5)), '1'); // no tier in the level: the first waystone
  assert.equal(tier(MapRun.iconHtml('MapUberBoss_Foo', 0)), '1');
  assert.equal(art(MapRun.iconHtml('G3_10', 0)), 'https://cdn.poe2db.tw/image/Art/2DItems/Maps/UltimatumTrialItem.webp');
  assert.match(MapRun.iconHtml('G3_10', 0), /title="Trial of Chaos"/);
  assert.match(MapRun.iconHtml('MapAlpha', 71), /title="Waystone, tier 7"/);
  assert.equal(MapRun.iconHtml('G3_10_Airlock'), '');
  assert.equal(MapRun.iconHtml('HideoutFelled'), '');
  assert.equal(MapRun.iconHtml(undefined), '');
});

test('the 16 waystone pictures are the trade site\'s, one for each tier, in order', async () => {
  const { WAYSTONE_ART } = await load('features', 'maprun', 'waystones.js');
  assert.equal(WAYSTONE_ART.length, 16);
  WAYSTONE_ART.forEach((u, i) => assert.match(u, new RegExp('^https://web\\.poecdn\\.com/gen/image/[A-Za-z0-9+_=-]+/[0-9a-f]+/EndgameMap' + (i + 1) + '\\.png$')));
});
