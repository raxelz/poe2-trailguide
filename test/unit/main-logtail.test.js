// main/logtail.js on real temp files: the catch-up when the app starts, following the log as the game writes, the run scan, the area list.
// (The same through main.js's ipc handlers is in main-process.test.js.)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createLogTail } = require('../../main/logtail.js');
const { createLogParser } = require('../../main/logparse.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-logtail-'));
let n = 0;
const file = (text = '') => { const p = path.join(dir, `Client-${++n}.txt`); fs.writeFileSync(p, text); return p; };

// lines at a given second after 10:00:00
const at = (sec) => { const d = new Date(Date.UTC(2026, 11, 24, 10, 0, sec)); return d.toISOString().replace('T', ' ').replace(/-/g, '/').slice(0, 19); };
const L = (sec, rest) => `${at(sec)} 111111 aaaa [INFO Client 1234] ${rest}\n`;
const area = (sec, id, level = 1) => L(sec, `Generating level ${level} area "${id}" with seed 77`);
const zone = (sec, name) => L(sec, `: You have entered ${name}.`);
const levelUp = (sec, name, level, cls = 'Ranger') => L(sec, `: ${name} (${cls}) is now level ${level}`);
const slain = (sec, name) => L(sec, `: ${name} has been slain.`);
const join = (sec, name) => L(sec, `: ${name} has joined the area.`);
const say = (sec, who, text) => L(sec, `${who}: ${text}`);
const reward = (sec, who, text) => L(sec, who ? `: ${who} has received ${text}.` : `: You have received ${text}.`);

// the log reader with a disk that does not watch for real: the test calls the watcher itself
function make() {
  const sent = [], watchers = [], unwatched = [];
  const fsx = Object.create(fs);
  fsx.watchFile = (p, opts, cb) => watchers.push({ p, opts, cb });
  fsx.unwatchFile = (p) => unwatched.push(p);
  const parser = createLogParser();
  const t = createLogTail({ fs: fsx, parser, send: (type, data) => sent.push([type, data]) });
  t.sent = sent; t.watchers = watchers; t.unwatched = unwatched;
  t.poke = (p) => watchers[watchers.length - 1].cb(fs.statSync(p)); // "the file changed": what fs.watchFile does every 300 ms
  return t;
}
const types = (sent) => sent.map((e) => e[0]);

test('start: no path, a path that is not there, and a good one', () => {
  const t = make();
  assert.deepEqual(t.start(''), { ok: false, error: 'No Client.txt path set' });
  const nope = path.join(dir, 'nope.txt');
  assert.deepEqual(t.start(nope), { ok: false, error: 'File not found: ' + nope });
  assert.equal(t.path(), null);
  const p = file(zone(1, 'Riverbank'));
  assert.deepEqual(t.start(p), { ok: true, path: p });
  assert.equal(t.path(), p);
  assert.equal(t.watchers.length, 1);
});

test('start says what the page needs to know: the newest zone and area, who is playing and their level', () => {
  const p = file(area(0, 'G1_1') + zone(1, 'Riverbank') + levelUp(2, 'Aria', 2) + area(10, 'G1_2', 2) + zone(11, 'Clearfell') + levelUp(20, 'Aria', 3));
  const t = make(); t.start(p);
  assert.deepEqual(t.sent, [
    ['level', { name: 'Aria', cls: 'Ranger', level: 3 }],
    ['area', { level: 2, id: 'G1_2', seed: '77', time: at(10), deaths: 0, catchup: true }],
    ['zone', { zone: 'Clearfell', time: at(11), catchup: true }],
  ]);
  assert.deepEqual(t.catchup(), {
    level: { name: 'Aria', cls: 'Ranger', level: 3 }, name: 'Aria', fresh: false,
    area: { level: 2, id: 'G1_2', seed: '77', time: at(10), deaths: 0, catchup: true }, zone: { zone: 'Clearfell', time: at(11), catchup: true },
  });
});

test('start on a log with nothing in it', () => {
  const t = make();
  assert.deepEqual(t.start(file('')), { ok: true, path: t.path() });
  assert.deepEqual(t.sent, []);
  assert.deepEqual(t.catchup(), { level: null, name: null, fresh: false, area: null, zone: null });
});

test('catch-up: your deaths since you entered the area are counted', () => {
  const p = file(area(0, 'G1_1') + levelUp(1, 'Aria', 2) + area(10, 'G1_2', 2) + slain(11, 'Aria') + slain(12, 'Aria'));
  const t = make(); t.start(p);
  assert.equal(t.catchup().area.deaths, 2);
  assert.deepEqual(t.catchup().level, { name: 'Aria', cls: 'Ranger', level: 2 });
  assert.equal(t.sent.find((e) => e[0] === 'area')[1].deaths, 2);
});

test('catch-up: a friend in your instance is not the character who is playing', () => {
  const p = file(levelUp(1, 'Aria', 5) + join(2, 'Pal') + levelUp(3, 'Pal', 40, 'Witch') + slain(4, 'Pal'));
  const t = make(); t.start(p);
  assert.equal(t.catchup().name, 'Aria');
  assert.deepEqual(t.catchup().level, { name: 'Aria', cls: 'Ranger', level: 5 });
});

test('catch-up: only a death or reward names someone, so the name is known but the level is not', () => {
  const t = make(); t.start(file(area(0, 'G1_2', 2) + slain(5, 'Aria')));
  assert.equal(t.catchup().name, 'Aria'); assert.equal(t.catchup().level, null);
  assert.deepEqual(t.sent.find((e) => e[0] === 'named'), ['named', { name: 'Aria' }]);
  const u = make(); u.start(file(area(0, 'G1_2', 2) + reward(5, 'Borin', '2 Gold')));
  assert.equal(u.catchup().name, 'Borin');
  assert.deepEqual(u.sent.find((e) => e[0] === 'named'), ['named', { name: 'Borin' }]);
  const v = make(); v.start(file(area(0, 'G1_2', 2) + reward(5, null, '2 Gold'))); // "You have received": nobody named
  assert.equal(v.catchup().name, null);
});

test('catch-up: a new character (the campaign start newer than every name) is "fresh"', () => {
  const t = make(); t.start(file(levelUp(1, 'Aria', 30) + area(100, 'G1_1')));
  assert.deepEqual([t.catchup().fresh, t.catchup().name, t.catchup().level], [true, null, null]);
  const u = make(); u.start(file(levelUp(1, 'Aria', 30) + area(100, 'G1_1') + levelUp(110, 'Borin', 2)));
  assert.deepEqual([u.catchup().fresh, u.catchup().name], [false, 'Borin']); // somebody was named after it
});

test('catch-up: the respawn after dying in the Riverbank is not a new character (30 seconds)', () => {
  const log = (gap) => levelUp(1, 'Aria', 3) + slain(10, 'Aria') + area(10 + gap, 'G1_1');
  const within = make(); within.start(file(log(30)));
  assert.deepEqual([within.catchup().fresh, within.catchup().name], [false, 'Aria']); // exactly 30 s still counts as the respawn
  const later = make(); later.start(file(log(31)));
  assert.deepEqual([later.catchup().fresh, later.catchup().name], [true, null]);
});

test('catch-up reads back through a log of several steps (4 MB each) until it knows', () => {
  const noise = L(0, 'Some engine line that means nothing '.repeat(40)).repeat(Math.ceil(9 * 1024 * 1024 / 1500)); // ~9 MB, newest
  const p = file(area(0, 'G1_1') + zone(1, 'Riverbank') + levelUp(2, 'Aria', 7) + area(3, 'G1_2', 2) + noise);
  const t = make(); t.start(p);
  assert.equal(fs.statSync(p).size > 8.5 * 1024 * 1024, true);
  assert.deepEqual(t.catchup().level, { name: 'Aria', cls: 'Ranger', level: 7 });
  assert.equal(t.catchup().zone.zone, 'Riverbank'); // from the oldest step, with the newest ones holding no zone
  assert.equal(t.catchup().area.id, 'G1_2');
  assert.equal(t.catchup().area.deaths, 0);
});

test('following the log: the lines added since the last look become events, once', () => {
  const p = file(zone(0, 'Riverbank'));
  const t = make(); t.start(p); t.sent.length = 0;
  fs.appendFileSync(p, zone(5, 'Clearfell') + say(6, 'Una', 'Hello.'));
  t.poke(p);
  assert.deepEqual(t.sent, [['zone', { zone: 'Clearfell', time: at(5) }], ['say', { who: 'Una', text: 'Hello.', time: at(6) }]]);
  t.sent.length = 0; t.poke(p); assert.deepEqual(t.sent, []); // nothing new
  fs.appendFileSync(p, zone(9, 'Mud Burrow')); t.poke(p);
  assert.deepEqual(types(t.sent), ['zone']);
});

test('following the log: lines already there when it started are not repeated', () => {
  const p = file(zone(0, 'Riverbank') + zone(1, 'Clearfell'));
  const t = make(); t.start(p); t.sent.length = 0;
  t.poke(p);
  assert.deepEqual(t.sent, []);
});

test('following the log: a log that starts over (a new session) is read from its beginning', () => {
  const p = file(zone(0, 'Riverbank') + zone(1, 'Clearfell') + zone(2, 'Mud Burrow'));
  const t = make(); t.start(p); t.sent.length = 0;
  fs.writeFileSync(p, zone(50, 'Grelwood'));
  t.poke(p);
  assert.deepEqual(t.sent, [['zone', { zone: 'Grelwood', time: at(50) }]]);
});

test('following the log: never more than the last megabyte of what was added', () => {
  const p = file('');
  const t = make(); t.start(p); t.sent.length = 0;
  const junk = L(0, 'x'.repeat(100)).repeat(Math.ceil(1.5 * 1024 * 1024 / 140));
  fs.appendFileSync(p, zone(1, 'Lost Zone') + junk + zone(2, 'Kept Zone'));
  t.poke(p);
  assert.deepEqual(t.sent.map((e) => e[1].zone), ['Kept Zone']); // the first zone was before the last 1 MB
});

test('following the log: friends who join in the new lines are noticed from then on', () => {
  const p = file(zone(0, 'Riverbank'));
  const t = make(); t.start(p); t.sent.length = 0;
  fs.appendFileSync(p, join(1, 'Pal') + levelUp(2, 'Pal', 9) + levelUp(3, 'Aria', 4)); t.poke(p);
  assert.deepEqual(t.sent.map((e) => e[1].name), ['Aria']);
});

test('start again (or stop) lets go of the file that was watched', () => {
  const p = file(zone(0, 'A')), q = file(zone(0, 'B'));
  const t = make(); t.start(p); assert.deepEqual(t.unwatched, []);
  t.start(q); assert.deepEqual(t.unwatched, [p]); assert.equal(t.path(), q);
  t.stop(); assert.deepEqual(t.unwatched, [p, q]); assert.equal(t.path(), null);
  t.stop(); assert.deepEqual(t.unwatched, [p, q]); // nothing more to let go of
  t.sent.length = 0; fs.appendFileSync(q, zone(5, 'C')); t.poke(q);
  assert.deepEqual(t.sent, []); // a late call of the old watcher does nothing
});

test('start of a missing file stops following the old one', () => {
  const p = file(zone(0, 'A'));
  const t = make(); t.start(p);
  t.start(path.join(dir, 'gone.txt'));
  assert.equal(t.path(), null); assert.deepEqual(t.unwatched, [p]);
});

test('scan: the spoken lines, rewards and areas of the current character, each with the zone it happened in', async () => {
  const p = file(
    say(0, 'Una', 'Old character talk.') + levelUp(1, 'Aria', 3) +
    levelUp(10, 'Borin', 2) + area(11, 'G1_1') + zone(12, 'Riverbank') + say(13, 'Una', 'Hello.') + L(14, ': Collected a Silver Key') + L(15, ': Requires a Gold Key to open') +
    zone(20, 'Clearfell') + reward(21, null, '2 Passive Skill Points') + L(22, 'Successfully allocated passive skill id: AscendancyMonk1, hash: 1') +
    join(23, 'Pal') + levelUp(24, 'Pal', 40) + levelUp(25, 'Borin', 3) + L(26, ': 2 Death Crystals remaining'),
  );
  const t = make();
  const ev = await t.scan(p);
  assert.deepEqual(ev.map((e) => [e.t, e.zone, e.d.zone || e.d.who || e.d.id || e.d.kind || e.d.text]), [
    ['area', '', 'G1_1'], ['zone', 'Riverbank', 'Riverbank'], ['say', 'Riverbank', 'Una'], ['key', 'Riverbank', 'Silver'], ['nokey', 'Riverbank', 'Gold'],
    ['zone', 'Clearfell', 'Clearfell'], ['reward', 'Clearfell', '2 Passive Skill Points'], ['passive', 'Clearfell', 'AscendancyMonk1'],
  ]); // from just after Aria's last line (what was said before it is hers); levels and crystals are not events here
});

test('scan: with one character in the whole log, all of it', async () => {
  const p = file(zone(0, 'Riverbank') + levelUp(1, 'Aria', 2) + say(2, 'Una', 'Hi.') + levelUp(3, 'Aria', 3) + say(4, 'Una', 'Bye.'));
  const ev = await make().scan(p);
  assert.deepEqual(ev.map((e) => e.t), ['zone', 'say', 'say']);
});

test('scan: a friend\'s name is not another character', async () => {
  const p = file(levelUp(0, 'Aria', 2) + say(1, 'Una', 'First.') + join(2, 'Pal') + slain(3, 'Pal') + say(4, 'Una', 'Second.'));
  const ev = await make().scan(p);
  assert.deepEqual(ev.map((e) => e.d.text), ['First.', 'Second.']);
});

test('scan: nothing to scan', async () => {
  assert.deepEqual(await make().scan(''), []);
  assert.deepEqual(await make().scan(file('')), []);
  await assert.rejects(make().scan(path.join(dir, 'missing.txt')));
});

test('scan reaches back over several 4 MB steps to where the character began', async () => {
  const noise = L(0, 'Some engine line that means nothing '.repeat(40)).repeat(Math.ceil(9 * 1024 * 1024 / 1500));
  const p = file(say(0, 'Una', 'Before.') + levelUp(1, 'Aria', 3) + levelUp(2, 'Borin', 1) + say(3, 'Una', 'Start.') + noise + say(4, 'Una', 'End.'));
  const ev = await make().scan(p);
  assert.deepEqual(ev.map((e) => e.d.text), ['Start.', 'End.']);
});

test('areas: every area load since the campaign start, oldest first, and the level-ups between', async () => {
  const p = file(area(0, 'G1_town') + area(5, 'G1_1') + levelUp(6, 'Aria', 2) + area(10, 'G1_2', 2) + zone(11, 'x') + area(20, 'G1_3', 3));
  const t = make();
  assert.deepEqual((await t.areas(p)), [
    { time: at(5), id: 'G1_1', level: 1 }, { time: at(6), lvlName: 'Aria', level: 2 }, { time: at(10), id: 'G1_2', level: 2 }, { time: at(20), id: 'G1_3', level: 3 },
  ]);
});

test('areas: since a time, without needing a campaign start', async () => {
  const p = file(area(0, 'G1_town') + area(5, 'G1_2', 2) + area(10, 'G1_3', 3));
  const t = make();
  assert.deepEqual((await t.areas(p, at(5))).map((e) => e.id), ['G1_2', 'G1_3']);
  assert.deepEqual((await t.areas(p, at(6))).map((e) => e.id), ['G1_3']);
  assert.deepEqual((await t.areas(p, at(99))), []);
  assert.deepEqual((await t.areas(p)), []); // no campaign start in this log
});

test('areas: the same moment is listed once, and a missing file or path is an empty list', async () => {
  const p = file(area(5, 'G1_1') + area(5, 'G1_1') + area(6, 'G1_2'));
  assert.deepEqual((await make().areas(p)).map((e) => e.id), ['G1_1', 'G1_2']);
  assert.deepEqual((await make().areas(path.join(dir, 'missing.txt'))), []);
  assert.deepEqual((await make().areas('')), []);
});

test('areas: reads back over several steps to find the campaign start', async () => {
  const noise = L(0, 'Some engine line that means nothing '.repeat(40)).repeat(Math.ceil(9 * 1024 * 1024 / 1500));
  const p = file(area(1, 'G1_1') + area(2, 'G1_2', 2) + noise + area(3, 'G1_3', 3));
  assert.deepEqual((await make().areas(p)).map((e) => e.id), ['G1_1', 'G1_2', 'G1_3']);
});

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

// ── the edges of the 4 MB steps, the caps, and the rules that only show with more than one step ─────────────────────────────────
const CH = 4 * 1024 * 1024;
const junk = (len) => (len <= 0 ? '' : 'y'.repeat(len - 1) + '\n'); // lines that mean nothing, exactly len characters
const cut = (line, offset, after = '') => junk(CH - (line.length - offset) - after.length); // the text to put between `line` and `after` for the newest step to start `offset` characters into `line`
const busy = (what, size) => L(0, 'Some engine line that means nothing '.repeat(40)).repeat(Math.ceil(size / 1500)) + what; // roughly `size` bytes of nothing, then `what`

test('catch-up over several steps: the newest zone and area win, deaths add up across steps, nothing is carried from before the area', () => {
  // oldest → newest:  [G1_1, Riverbank, Aria level 7]  5 MB of nothing  [death, area G1_2, Clearfell, death]  5 MB of nothing with two deaths at the very end
  const p = file(area(0, 'G1_1') + zone(1, 'Riverbank') + levelUp(2, 'Aria', 7) + busy('', 5 * 1024 * 1024) + slain(3, 'Aria') + area(4, 'G1_2', 2) + zone(5, 'Clearfell') + slain(6, 'Aria') + busy('', 5 * 1024 * 1024) + slain(7, 'Aria') + slain(8, 'Aria'));
  const t = make(); t.start(p);
  assert.equal(t.catchup().zone.zone, 'Clearfell'); // not the Riverbank further back
  assert.equal(t.catchup().area.id, 'G1_2'); // not G1_1
  assert.equal(t.catchup().area.deaths, 3); // one after the area in its step + two newer; the death before the area does not count
  assert.deepEqual(t.catchup().level, { name: 'Aria', cls: 'Ranger', level: 7 });
});

test('catch-up: a character who was only named by a death is not replaced by an older one\'s level-up', () => {
  const t = make(); t.start(file(levelUp(1, 'Borin', 30) + slain(5, 'Aria')));
  assert.deepEqual([t.catchup().name, t.catchup().level], ['Aria', null]);
});

test('catch-up: a death after the campaign start means that character, not a fresh one', () => {
  const t = make(); t.start(file(area(0, 'G1_1') + slain(5, 'Aria')));
  assert.deepEqual([t.catchup().fresh, t.catchup().name], [false, 'Aria']);
});

test('catch-up: a campaign start soon after a level-up (not a death) is a fresh character', () => {
  const t = make(); t.start(file(levelUp(1, 'Aria', 30) + area(10, 'G1_1')));
  assert.deepEqual([t.catchup().fresh, t.catchup().name], [true, null]);
});

test('catch-up: "You have received" names nobody, so it changes nothing', () => {
  const t = make(); t.start(file(area(0, 'G1_1') + reward(5, null, '2 Gold')));
  assert.deepEqual([t.catchup().fresh, t.catchup().name], [true, null]);
});

test('friends are forgotten when another log is started, and looked at again when the same one is started again', () => {
  const p = file(levelUp(1, 'Pal', 9, 'Witch')), q = file(levelUp(1, 'Aria', 4));
  const t = make();
  t.start(p); assert.equal(t.catchup().name, 'Pal'); // nobody said Pal was a friend
  fs.appendFileSync(p, join(2, 'Pal')); // now the log says so
  t.start(p); assert.equal(t.catchup().name, null);
  t.start(q); assert.equal(t.catchup().name, 'Aria');
  const r = file(levelUp(1, 'Pal', 9, 'Witch')); // Pal, in another log, where nobody said so
  t.start(r); assert.equal(t.catchup().name, 'Pal');
});

test('a friend who joined long before (in an older step) is still a friend: starting reads the whole log for them', () => {
  const log = join(0, 'Pal') + busy('', 5 * 1024 * 1024) + levelUp(5, 'Pal', 9, 'Witch');
  const p = file(levelUp(1, 'Pal', 9, 'Witch')); // at first nobody has said Pal is a friend
  const t = make(); t.start(p);
  assert.equal(t.catchup().name, 'Pal');
  fs.writeFileSync(p, log); // the log now holds the join, further back than the catch-up reads
  t.start(p); // starting the same log again looks for friends again
  assert.equal(t.catchup().name, null);
});

test('catch-up: a reward that names nobody does not stop the search for the character\'s level', () => {
  const t = make(); t.start(file(levelUp(1, 'Aria', 5) + reward(2, null, '2 Gold') + slain(3, 'Aria')));
  assert.deepEqual(t.catchup().level, { name: 'Aria', cls: 'Ranger', level: 5 });
});

test('the log is looked at every 300 milliseconds', () => {
  const t = make(); t.start(file(zone(0, 'A')));
  assert.deepEqual(t.watchers[0].opts, { interval: 300 });
});

test('a line cut by the edge of a step is read whole from the step before (start)', () => {
  const line = area(10, 'G1_2', 2);
  const p = file(levelUp(0, 'Aria', 3) + line + cut(line, 51)); // the newest step begins at "Generating level 2 area…"
  const t = make(); t.start(p);
  assert.deepEqual(t.catchup().area, { level: 2, id: 'G1_2', seed: '77', time: at(10), deaths: 0, catchup: true });
});

test('areas: the rest of the main process gets turns while a long log is read (it is not one block of work)', async () => {
  const p = file(area(1, 'G1_1') + area(2, 'G1_2', 2) + L(0, 'An engine line that means nothing at all').repeat(60000) + area(3, 'G1_3', 3));
  let turns = 0, running = true;
  const tick = () => { turns++; if (running) setImmediate(tick); };
  setImmediate(tick);
  const got = await make().areas(p);
  running = false;
  assert.deepEqual(got.map((e) => e.id), ['G1_1', 'G1_2', 'G1_3']);
  assert.ok(turns >= 5,'only ' + turns + ' turns for the rest of the program while 60,000 lines were read');
});

test('a line cut by the edge of a step is read whole from the step before (areas)', async () => {
  const line = area(10, 'G1_2', 2);
  const p = file(area(0, 'G1_1') + line + cut(line, 51));
  assert.deepEqual((await make().areas(p)), [{ time: at(0), id: 'G1_1', level: 1 }, { time: at(10), id: 'G1_2', level: 2 }]);
});

test('a line in the overlap of two steps is listed once (areas)', async () => {
  const line = area(7, 'G1_2', 2);
  // the newest step is the last 4 MB: a line it throws away (it may be cut), then G1_2, which the step before also reads (its 4096-character overlap)
  const p = file(area(0, 'G1_1') + junk(100) + junk(200) + line + junk(CH - 200 - line.length));
  const ids = (await make().areas(p)).map((e) => e.id);
  assert.deepEqual(ids, ['G1_1', 'G1_2']);
});

test('two things at the same second are both listed (areas)', async () => {
  const p = file(area(5, 'G1_1') + levelUp(5, 'Aria', 2) + levelUp(5, 'Aria', 3));
  assert.deepEqual((await make().areas(p)).map((e) => e.level), [1, 2, 3]);
});

test('scan: a line that names a character, cut by the edge of a step, is still seen whole', async () => {
  const aria = levelUp(10, 'Aria', 3), after = say(11, 'Una', 'After.') + levelUp(12, 'Borin', 2);
  const p = file(say(0, 'Una', 'Before.') + aria + cut(aria, 55, after) + after);
  // the newest step starts 55 characters into Aria's line, in the middle of her name; the text before it is read back with a small overlap
  const ev = await make().scan(p);
  assert.deepEqual(ev.map((e) => e.d.text), ['After.']);
});

test('scan stops after about 50,000 events (checked between steps)', async () => {
  const one = L(0, 'Una: ' + 'x'.repeat(40)); // about 100 bytes: a step holds about 42,000 of them, so 50,000 is passed in the second
  const p = file(levelUp(0, 'Aria', 1) + one.repeat(Math.ceil(12 * 1024 * 1024 / one.length)));
  const ev = await make().scan(p);
  assert.equal(ev.length > 70000 && ev.length < 100000, true, 'events: ' + ev.length);
});
