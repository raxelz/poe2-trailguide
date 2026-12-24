// Which game-log line belongs to which route step (renderer/features/campaign/matching.js), with a hand-made state.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'campaign', 'matching.js')).href);

// a small route: Act 1 has Clearfell Encampment (id c1) and Clearfell (c2); Act 2 has a second "Clearfell Encampment" (c3, a repeat of the name)
const state = (o = {}) => ({
  flat: [{ id: 'c1', name: 'Clearfell Encampment', act: 1 }, { id: 'c2', name: 'Clearfell', act: 1 }, { id: 'c3', name: 'Clearfell Encampment', act: 2 }],
  cur: 0, alias: {}, done: {}, hint: {}, dismissed: {}, visited: {}, zoneIds: { 'clearfell encampment': ['c1', 'c3'] }, replaying: false,
  recvIdx: [], sayIdx: [], talkIdx: [], enterIdx: [], reachIdx: [], areaIdx: [],
  maxReach() { return this.reach ?? 0; }, earned() { return this.earnedYes ?? false; },
  ...o,
});

test('names: say-text, template text, rewards and zone names are made comparable', async () => {
  const m = await load();
  assert.equal(m.sayNorm('  It’s   OPEN!  '), "it's open!");
  assert.equal(m.sayNorm(null), '');
  assert.equal(m.plain('Kill {boss:Rathbreaker} now'), 'Kill Rathbreaker now');
  assert.equal(m.recvKey('+10% to [Resistances|Cold Resistance]'), '+10% cold resistance');
  assert.equal(m.recvKey('+10% Cold Resistance'), '+10% cold resistance');
  assert.equal(m.recvKey('2 Passive Skill Points'), '2 passive skill points');
  assert.equal(m.rawNorm('The Grelwood (Act 1) — hub'), 'grelwood');
  assert.equal(m.rawNorm("Mawdun's Mine!"), "mawdun's mine");
});

test('norm lets an area listed under "also" be the zone it belongs to', async () => {
  const m = await load();
  const s = state({ alias: { 'tomb of the consort': 'cemetery of the eternals' } });
  assert.equal(m.norm(s, 'Tomb of the Consort'), 'cemetery of the eternals');
  assert.equal(m.norm(s, 'The Clearfell'), 'clearfell');
});

test('ts reads a log time as milliseconds, and 0 when it cannot', async () => {
  const m = await load();
  assert.equal(m.ts('2026/12/09 23:43:48'), Date.parse('2026-12-09T23:43:48'));
  assert.equal(m.ts(''), 0);
  assert.equal(m.ts(undefined), 0);
  assert.equal(m.ts('nonsense'), 0);
});

test('logCtx: no zone is where you are now; a name gives every act that has a zone of that name', async () => {
  const m = await load();
  const s = state({ cur: 1 });
  assert.deepEqual([m.logCtx(s, undefined).zone, [...m.logCtx(s, undefined).acts]], ['clearfell', [1]]);
  const c = m.logCtx(s, 'Clearfell Encampment');
  assert.equal(c.zone, 'clearfell encampment');
  assert.deepEqual([...c.acts].sort(), [1, 2]);
  assert.equal(m.logCtx(s, 'Nowhere').acts.size, 0);
  assert.equal(m.logCtx(state({ flat: [] }), undefined).zone, '');
});

test('open: a step can be suggested only while it is not ticked, suggested or dismissed; dtime reads old saves', async () => {
  const m = await load();
  const s = state({ done: { a: true }, hint: { b: true }, dismissed: { c: 5000, d: true } });
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map((id) => m.open(s, id)), [false, false, false, false, true]);
  assert.equal(m.dtime(s, 'c'), 5000);
  assert.equal(m.dtime(s, 'd'), 1); // a plain true: "a while ago"
  assert.equal(m.dtime(s, 'e'), 0);
});

test('matchReward finds the step for a received reward in this act and zone, unless it was ticked or dismissed', async () => {
  const m = await load();
  const step = { id: 'r1', act: 1, key: '2 passive skill points', zone: '' };
  const s = state({ recvIdx: [step] });
  assert.equal(m.matchReward(s, '2 Passive Skill Points', undefined, '', 1000), step);
  assert.equal(m.matchReward(s, '3 Passive Skill Points', undefined, '', 1000), undefined);
  s.cur = 2; // Act 2: the step is for Act 1
  assert.equal(m.matchReward(s, '2 Passive Skill Points', undefined, '', 1000), undefined);
  const z = state({ recvIdx: [{ ...step, zone: 'clearfell' }], cur: 1 });
  assert.ok(m.matchReward(z, '2 Passive Skill Points', undefined, '', 1000));
  z.cur = 0;
  assert.equal(m.matchReward(z, '2 Passive Skill Points', undefined, '', 1000), undefined); // wrong zone
  assert.ok(m.matchReward(z, '2 Passive Skill Points', 'Clearfell', '', 1000)); // named zone
  assert.equal(m.matchReward(state({ recvIdx: [step], done: { r1: true } }), '2 Passive Skill Points', undefined, '', 1000), undefined);
});

test('matchReward: a reward received after you unticked the step ticks it again, one received before does not', async () => {
  const m = await load();
  const step = { id: 'r1', act: 1, key: 'x', zone: '' };
  const s = state({ recvIdx: [step], dismissed: { r1: Date.parse('2026-12-09T20:00:00') } });
  assert.ok(m.matchReward(s, 'x', undefined, '2026/12/09 21:00:00', 0)); // later
  assert.equal(m.matchReward(s, 'x', undefined, '2026/12/09 19:00:00', 0), undefined); // earlier
  assert.ok(m.matchReward(state({ recvIdx: [step], dismissed: { r1: 10 } }), 'x', undefined, '', 20)); // no log time: "now" is used
});

test('matchSay: a spoken line that starts as the step says; else a "talk" step that is open, in its zone, after the steps it follows', async () => {
  const m = await load();
  const say = { id: 's1', act: 1, who: 'una', say: "it's open" };
  const s = state({ sayIdx: [say] });
  assert.deepEqual(m.matchSay(s, 'Una', "It’s open! Come in", undefined), [say]);
  assert.deepEqual(m.matchSay(s, 'Una', 'Hello', undefined), []);
  assert.deepEqual(m.matchSay(s, 'Renly', "It's open", undefined), []);
  const talk = { id: 't1', act: 1, who: 'renly', zone: 'clearfell encampment', after: ['s0'], own: '', via: '', stop: 0 };
  const t = state({ talkIdx: [talk], done: { s0: true } });
  assert.deepEqual(m.matchSay(t, 'Renly', 'anything', undefined), [talk]);
  assert.deepEqual(m.matchSay(state({ talkIdx: [talk] }), 'Renly', 'anything', undefined), []); // the step it follows is not done
  assert.deepEqual(m.matchSay(state({ talkIdx: [talk], done: { s0: true, t1: true } }), 'Renly', 'x', undefined), []); // already ticked
  assert.deepEqual(m.matchSay(state({ talkIdx: [talk], done: { s0: true }, cur: 1 }), 'Renly', 'x', undefined), []); // not in that zone
  // an errand is only listened for once you have been to the zone it follows from
  const own = { ...talk, own: 'c2' };
  assert.deepEqual(m.matchSay(state({ talkIdx: [own], done: { s0: true } }), 'Renly', 'x', undefined), []);
  assert.deepEqual(m.matchSay(state({ talkIdx: [own], done: { s0: true }, visited: { 'z:c2': true } }), 'Renly', 'x', undefined), [own]);
  // "via": visited, or standing at its stop right now (but not while the log is being replayed)
  const via = { ...talk, via: 'c2', stop: 0 };
  assert.deepEqual(m.matchSay(state({ talkIdx: [via], done: { s0: true } }), 'Renly', 'x', undefined), [via]); // cur === stop
  assert.deepEqual(m.matchSay(state({ talkIdx: [via], done: { s0: true }, replaying: true }), 'Renly', 'x', undefined), []);
});

test('ownZoneReached: a zone the route uses twice only counts for its later stop once you got that far', async () => {
  const m = await load();
  assert.equal(m.ownZoneReached(state(), 'nope'), true); // not in the route: no condition
  assert.equal(m.ownZoneReached(state({ cur: 1 }), 'c2'), true); // a zone with one stop: standing in it is enough
  assert.equal(m.ownZoneReached(state({ cur: 2 }), 'c3'), false); // a repeated name, not reached yet (maxReach 0)
  assert.equal(m.ownZoneReached(state({ cur: 2, reach: 2, earnedYes: true }), 'c3'), true);
  assert.equal(m.ownZoneReached(state({ cur: 2, reach: 2, earnedYes: false }), 'c3'), false);
  assert.equal(m.ownZoneReached(state({ cur: 1, replaying: true }), 'c2'), false); // replaying: where you are now says nothing
  assert.equal(m.ownZoneReached(state({ cur: 1, replaying: true, visited: { 'z:c2': true } }), 'c2'), true);
});

test('matchEnter: the "Enter X" steps of a zone you just entered, not ticked or dismissed, after what they follow', async () => {
  const m = await load();
  const h = { id: 'e1', act: 1, zone: 'clearfell', after: null, from: '' };
  assert.deepEqual(m.matchEnter(state({ enterIdx: [h] }), 'Clearfell'), [h]);
  assert.deepEqual(m.matchEnter(state({ enterIdx: [h] }), 'Clearfell Encampment'), []);
  assert.deepEqual(m.matchEnter(state({ enterIdx: [h], done: { e1: true } }), 'Clearfell'), []);
  assert.deepEqual(m.matchEnter(state({ enterIdx: [{ ...h, after: ['x'] }] }), 'Clearfell'), []); // the step before is not done
  assert.deepEqual(m.matchEnter(state({ enterIdx: [{ ...h, after: ['x'] }], hint: { x: true } }), 'Clearfell'), [{ ...h, after: ['x'] }]); // a suggestion counts
  // a place the route has no stop of its own for is in no act: its name is enough
  const free = { id: 'e2', act: 9, zone: 'temple of chaos', after: null, from: '' };
  assert.deepEqual(m.matchEnter(state({ enterIdx: [free] }), 'Temple of Chaos'), [free]);
  assert.deepEqual(m.matchEnter(state({ enterIdx: [{ ...h, from: 'c2' }] }), 'Clearfell'), []); // only after you were in the step's own zone
});

test('matchReached: steps whose zone you visited before entering the one named', async () => {
  const m = await load();
  const h = { id: 'r1', to: 'clearfell', from: 'c1' };
  assert.deepEqual(m.matchReached(state({ reachIdx: [h], visited: { 'z:c1': true } }), 'Clearfell'), [h]);
  assert.deepEqual(m.matchReached(state({ reachIdx: [h] }), 'Clearfell'), []);
  assert.deepEqual(m.matchReached(state({ reachIdx: [h], visited: { 'z:c1': true }, done: { r1: true } }), 'Clearfell'), []);
  assert.deepEqual(m.matchReached(state({ reachIdx: [h], visited: { 'z:c1': true } }), 'Elsewhere'), []);
});

test('matchArea: an area id matches a whole id or a prefix, unless the step is ticked or dismissed', async () => {
  const m = await load();
  const whole = { id: 'a1', area: 'G1_1', whole: true }, prefix = { id: 'a2', area: 'G1_' };
  const s = state({ areaIdx: [whole, prefix] });
  assert.deepEqual(m.matchArea(s, 'G1_1'), [whole, prefix]);
  assert.deepEqual(m.matchArea(s, 'G1_12'), [prefix]);
  assert.deepEqual(m.matchArea(s, 'G2_1'), []);
  assert.deepEqual(m.matchArea(state({ areaIdx: [whole, prefix], done: { a2: true }, dismissed: { a1: 1 } }), 'G1_1'), []);
});

test('matchSay only matches a line that STARTS as the step says, not one that has it in the middle', async () => {
  const m = await load();
  const say = { id: 's1', act: 1, who: 'una', say: "it's open" };
  assert.deepEqual(m.matchSay(state({ sayIdx: [say] }), 'Una', "Well, it's open", undefined), []);
});

test('matchReward: a reward at the very moment you unticked the step does not tick it again', async () => {
  const m = await load();
  const step = { id: 'r1', act: 1, key: 'x', zone: '' };
  const at = Date.parse('2026/12/09 20:00:00'.replace(/\//g, '-').replace(' ', 'T'));
  assert.equal(m.matchReward(state({ recvIdx: [step], dismissed: { r1: at } }), 'x', undefined, '2026/12/09 20:00:00', 0), undefined);
  assert.ok(m.matchReward(state({ recvIdx: [step], dismissed: { r1: at } }), 'x', undefined, '2026/12/09 20:00:01', 0));
});
