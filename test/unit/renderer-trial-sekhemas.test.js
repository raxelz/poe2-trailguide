// The Trial of the Sekhemas (areas "Sanctum_..."): at its endgame level the Mapping tab sees it as a run, like the Trial of Chaos; the story one (level 22 in Act 2) is not.
// The Advisor's line after the boss is the one in a real Client.txt: "Balbala, the Advisor: I knew you would succeed!"
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (...parts) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', ...parts)).href);

async function makeMapRun() {
  // a page that is not there: the little that the factory touches while it is made
  const el = () => new Proxy(function () {}, { get: (_, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : () => el()), set: () => true, apply: () => el() });
  globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el(), getElementById: () => el(), createElement: () => el(), hidden: false };
  globalThis.window = { addEventListener() {} };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.requestAnimationFrame = () => 0;
  const { createMapRun } = await load('features', 'maprun', 'maprun.js');
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0; // the Mapping tab's clock starts when it is made: not here, or the test would never end
  try { return createMapRun({ clock: { now: () => 0 }, peers: {} }); } finally { globalThis.setInterval = realSetInterval; }
}

test('MapRun: the endgame Trial of the Sekhemas is a run with no tier; the story one is not', async () => {
  const MapRun = await makeMapRun();
  const end = MapRun.adj({ id: 'Sanctum_1_Foyer_1', level: 75, seed: '1' });
  assert.equal(end.level, 0);
  assert.equal(end.raw, 75);
  assert.equal(MapRun.isTrial(end), true);
  const story = MapRun.adj({ id: 'Sanctum_1_Foyer_1', level: 22, seed: '1' }); // Act 2: a step of the campaign
  assert.equal(story.level, 22);
  assert.equal(MapRun.isTrial(story), false);
  assert.equal(MapRun.isTrial({ id: 'G2_13', level: 0, raw: 75 }), false); // the hall outside it
  assert.equal(MapRun.trialId('G3_10'), true);
  assert.equal(MapRun.trialId('Sanctum_1_Foyer_1'), true);
  assert.equal(MapRun.trialId('MapAlpha'), false);
});

test('MapRun: the picture is the Djinn Barya, the item that opens the trial', async () => {
  const MapRun = await makeMapRun();
  const html = MapRun.iconHtml('Sanctum_1_Foyer_1', 0);
  assert.equal(decodeURIComponent((html.match(/u=([^"]+)"/) || [])[1] || ''), 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/Sanctum/BalbalaCoin1.webp');
  assert.match(html, /title="Trial of the Sekhemas"/);
  assert.match(MapRun.iconHtml('G3_10', 0), /title="Trial of Chaos"/); // the other trial keeps its own
});

test('MapRun: the Advisor\'s win marks the Sekhemas run a success, and stops its clock', async () => {
  const MapRun = await makeMapRun();
  MapRun.run = { id: 'Sanctum_1_Foyer_1', seed: '1', name: 'Trial of the Sekhemas', level: 0, xp: 0, ups: 0, upTo: 0, spent: 600000, since: 1, at: 1, deaths: 0 };
  MapRun.redrawCard = () => {}; MapRun.scheduleFold = () => {}; // only the state is looked at, not the drawing
  MapRun.onTrialWon();
  assert.equal(MapRun.run.done, true);
  assert.equal(MapRun.run.result, 'win');
  assert.equal(MapRun.hist[0].id, 'Sanctum_1_Foyer_1');
  assert.equal(MapRun.hist[0].result, 'win');
});

test('Trial: the Advisor\'s line after the boss is a win only inside the trial, and one trial\'s win does not carry into another', async () => {
  const { createTrial } = await load('features', 'trial', 'trial.js');
  let won = 0;
  const Trial = createTrial({ peers: { MapRun: { onTrialWon: () => { won++; }, draw() {}, redrawCard() {} } } });
  Trial.draw = () => {};
  Trial.area('Sanctum_1_Foyer_1', '2026/12/25 02:00:00', 75);
  Trial.onSay({ who: 'Balbala, the Advisor', text: 'Stand tall.' });
  assert.equal(won, 0);
  Trial.onSay({ who: 'Balbala, the Advisor', text: 'I knew you would succeed!' });
  assert.equal(won, 1);
  assert.equal(Trial.bossDown, true);
  Trial.onSay({ who: 'Balbala, the Advisor', text: 'I knew you would succeed!', catchup: true }); // read again after a restart: no new win
  assert.equal(won, 1);
  Trial.area('G3_10', '2026/12/25 03:00:00', 76); // the other trial: the Sekhemas win does not carry over
  assert.equal(Trial.bossDown, false);
  Trial.onSay({ who: 'The Trialmaster', text: 'Halfway? Impressive.' });
  assert.equal(won, 1);
});
