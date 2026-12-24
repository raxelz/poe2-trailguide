// main/logparse.js: what each kind of line in Client.txt turns into. (The same lines through main.js's log:scan handler are in main-process.test.js.)
const test = require('node:test');
const assert = require('node:assert/strict');
const { createLogParser, NAME_RE, GEN_RE, LEVEL_RE } = require('../../main/logparse.js');

const T = '2026/12/24 10:00:00'; // the first 19 characters of a line are its time
const line = (rest, n = 1234) => `${T} 111111 aaaa [INFO Client ${n}] ${rest}`;
const events = (text, parser = createLogParser()) => { const out = []; parser.parseLines(text, (type, data) => out.push([type, data])); return out; };
const one = (text) => { const e = events(text); assert.equal(e.length, 1, text + ' → ' + JSON.stringify(e)); return e[0]; };

test('a new area: its level, id, seed (or none) and the time', () => {
  assert.deepEqual(one(line('Generating level 3 area "G1_3" with seed 1003')), ['area', { level: 3, id: 'G1_3', seed: '1003', time: T }]);
  assert.deepEqual(one(line('Generating level 12 area "G2_town"')), ['area', { level: 12, id: 'G2_town', seed: null, time: T }]);
});

test('the zone you entered, from either way the game words it', () => {
  assert.deepEqual(one(line(': You have entered Clearfell Encampment.')), ['zone', { zone: 'Clearfell Encampment', time: T }]);
  assert.deepEqual(one(line(': You have entered Clearfell.   ')), ['zone', { zone: 'Clearfell', time: T }]); // spaces at the end
  assert.deepEqual(one(line('[SCENE] Set Source [Heart of the Tribe]')), ['zone', { zone: 'Heart of the Tribe', time: T }]);
  assert.deepEqual(one(line('[SCENE] Set Source [  Padded  ]')), ['zone', { zone: 'Padded', time: T }]);
  assert.deepEqual(events(line('[SCENE] Set Source [(null)]')), []); // the game's "no zone"
  assert.deepEqual(events(line(': You have entered (null).')), []);
});

test('keys: picked up, and tried without one', () => {
  assert.deepEqual(one(line(': Collected a Silver Key')), ['key', { kind: 'Silver', time: T }]);
  assert.deepEqual(one(line(': Collected an Ancient Key')), ['key', { kind: 'Ancient', time: T }]);
  assert.deepEqual(one(line(': Requires a Gold Key to open')), ['nokey', { kind: 'Gold', time: T }]);
  assert.deepEqual(one(line(': Requires an Ornate Key to open')), ['nokey', { kind: 'Ornate', time: T }]);
});

test('ascendancy points taken (and given back), and the trial\'s crystals', () => {
  assert.deepEqual(one(line('Successfully allocated passive skill id: AscendancyHuntress2Small1, hash: 12')), ['passive', { id: 'AscendancyHuntress2Small1', off: false, time: T }]);
  assert.deepEqual(one(line('Successfully unallocated passive skill id: AscendancyHuntress2Small1, hash: 12')), ['passive', { id: 'AscendancyHuntress2Small1', off: true, time: T }]);
  assert.deepEqual(events(line('Successfully allocated passive skill id: Normal123, hash: 1')), []); // not an ascendancy node
  assert.deepEqual(one(line(': 3 Death Crystals remaining')), ['crystals', { left: 3 }]);
  assert.deepEqual(one(line(': 1 Death Crystal remaining')), ['crystals', { left: 1 }]);
});

test('level-ups, deaths and rewards name a character', () => {
  assert.deepEqual(one(line(': Tester (Ranger) is now level 12')), ['level', { name: 'Tester', cls: 'Ranger', level: 12 }]);
  assert.deepEqual(one(line(': Tester has been slain.')), ['named', { name: 'Tester', time: T }]);
  assert.deepEqual(one(line(': Faladune has received +10% to [Resistances|Cold Resistance].')), ['reward', { who: 'Faladune', text: '+10% to [Resistances|Cold Resistance]', time: T }]);
  assert.deepEqual(one(line(': You have received 2 Passive Skill Points.')), ['reward', { who: null, text: '2 Passive Skill Points', time: T }]);
});

test('"…has been revealed" is passed on as something said by Map', () => {
  assert.deepEqual(one(line(': The entrance to the Temple of Chaos has been revealed.')), ['say', { who: 'Map', text: 'The entrance to the Temple of Chaos has been revealed', time: T }]);
  assert.deepEqual(one(line(': The Eternal Blood Basin has been revealed.')), ['say', { who: 'Map', text: 'The Eternal Blood Basin has been revealed', time: T }]);
});

test('spoken lines: NPCs and bosses yes; chat, engine noise and long "names" no', () => {
  assert.deepEqual(one(line('Count Geonor: Easy prey!')), ['say', { who: 'Count Geonor', text: 'Easy prey!', time: T }]);
  assert.deepEqual(one(line('Una: Hello there, exile.   ')), ['say', { who: 'Una', text: 'Hello there, exile.', time: T }]);
  for (const chat of ['#Someone: global chat', '$Trade: wts', '%Party: hi', '&Guild: hi', '@From Someone: whisper', '[Debug]: x', ': leading colon: x']) assert.deepEqual(events(line(chat)), [], chat);
  for (const noise of ['Enumerated adapter: x', 'Tile hash: 1', 'Doodad hash: 1', 'Connecting to instance: x', 'Tried to open: x', 'Unable to: x', 'Got Instance Details: x', 'Wiping: x', 'Found: x', 'Attempting: x', 'Online: x'])
    assert.deepEqual(events(line(noise)), [], noise);
  assert.equal(events(line('Gotha: Not noise')).length, 1); // only the whole word is noise ("Got" is, "Gotha" is a name)
  assert.deepEqual(events(line('X'.repeat(62) + ': too long to be a name')), []);
  assert.equal(events(line('X'.repeat(61) + ': just short enough')).length, 1);
  assert.deepEqual(events('no brackets at all: nothing'), []);
});

test('a line is read as the first thing it is, and an empty text gives nothing', () => {
  const text = [line('Generating level 1 area "G1_1" with seed 1'), '', line(': You have entered Riverbank.'), '   '].join('\n');
  assert.deepEqual(events(text).map((e) => e[0]), ['area', 'zone']);
  assert.deepEqual(events(''), []);
});

test('Windows line endings', () => {
  assert.deepEqual(events([line(': You have entered Riverbank.'), line(': Collected a Silver Key')].join('\r\n') + '\r\n').map((e) => e[0]), ['zone', 'key']);
});

test('friends in your instance: their level-ups, deaths and rewards are not yours', () => {
  const p = createLogParser();
  const text = [
    line(': Friend (Witch) is now level 40'),
    line(': Friend has been slain.'),
    line(': Friend has received +10% to [Resistances|Cold Resistance].'),
    line(': Friend has joined the area.'), // it only says so after the lines above: all of the text is read for names first
    line(': Tester (Ranger) is now level 3'),
    line(': Tester has been slain.'),
    line(': You have received 2 Passive Skill Points.'),
  ].join('\n');
  assert.deepEqual(events(text, p).map((e) => e[0] + ':' + (e[1].name || e[1].who || e[1].text)), ['level:Tester', 'named:Tester', 'reward:2 Passive Skill Points']);
  assert.equal(p.isOther('Friend'), true);
  assert.equal(p.isOther('Tester'), false);
});

test('"left the area" counts too, and several names in one text', () => {
  const p = createLogParser();
  p.noteOthers([line(': Amy has left the area.'), line(': Bob has joined the area.'), line(': not a friend line')].join('\n'));
  assert.deepEqual([p.isOther('Amy'), p.isOther('Bob'), p.isOther('not')], [true, true, false]);
});

test('forgetOthers: they count again', () => {
  const p = createLogParser();
  p.noteOthers(line(': Friend has joined the area.'));
  assert.deepEqual(events(line(': Friend (Witch) is now level 40'), p), []);
  p.forgetOthers();
  assert.equal(p.isOther('Friend'), false);
  assert.equal(events(line(': Friend (Witch) is now level 40'), p).length, 1);
});

test('what the parser knows about friends is its own (two parsers do not share)', () => {
  const a = createLogParser(), b = createLogParser();
  a.noteOthers(line(': Friend has joined the area.'));
  assert.equal(b.isOther('Friend'), false);
});

test('the patterns main.js uses on its own', () => {
  assert.deepEqual('Generating level 4 area "G1_4" with seed 9'.match(GEN_RE).slice(1), ['4', 'G1_4', '9']);
  assert.deepEqual(': Tester (Ranger) is now level 12'.match(LEVEL_RE).slice(1), ['Tester', 'Ranger', '12']);
  const names = (s) => [...s.matchAll(new RegExp(NAME_RE.source, 'g'))].map((m) => m[1]);
  assert.deepEqual(names([line(': A (Ranger) is now level 2'), line(': B has been slain.'), line(': C has received a thing.'), line('Una: hi'), line(': You have received 1 Point.')].join('\n')), ['A', 'B', 'C']);
});
