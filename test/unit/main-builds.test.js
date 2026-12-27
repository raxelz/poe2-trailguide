// main/builds.js: the game's build planner (read the builds, import a build file) and the build files that land in Downloads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createBuilds, importBuildFile, looksLikeBuild } = require('../../main/builds.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-builds-'));
let n = 0;
const dirIn = (...parts) => { const d = path.join(tmp, String(++n), ...parts); fs.mkdirSync(d, { recursive: true }); return d; };
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

// a small stand-in for data/item-art.json
const ART = {
  bases: { 'ancient greatsword': 'Weapons/TwoHandSwords/Ancient', 'iron ring': 'Rings/Iron Ring', 'sapphire ring': 'Rings/Sapphire', 'greatsword': 'Weapons/Short', 'ring': 'Rings/Plain', 'sevench': 'Odd/Seven', 'abcdefgh': 'Eq/First', 'ijklmnop': 'Eq/Second' },
  uniques: { 'headhunter': 'Belts/Headhunter', 'iron ring': 'Rings/Unique Iron' },
  req: { 'ancient greatsword': 33, 'sapphire ring': 12, 'sabre': 7, 'ring': 1, 'sevench': 2, 'abcdefgh': 3, 'ijklmnop': 4, 'greatsword': 5 },
  gems: { supportgembrutalitytwo: ['Brutality II', 'Gems/Support/Brutality'], skillgemfireball: ['Fireball', 'Gems/Skill/Fireball'], supportgembrutalforce: ['Brutal Force', 'Gems/Support/Brutal Force'] },
};

// a whole world: Documents, a home folder (for OneDrive), Downloads, and the data folder; `game` says where the game's folder is
function world({ game = 'docs', art = ART, now = () => Date.now(), watchers } = {}) {
  const docs = dirIn('docs'), home = dirIn('home'), downloads = dirIn('dl'), data = dirIn('data');
  if (art) fs.writeFileSync(path.join(data, 'item-art.json'), JSON.stringify(art));
  const roots = { docs: path.join(docs, 'My Games', 'Path of Exile 2'), onedrive: path.join(home, 'OneDrive', 'Documents', 'My Games', 'Path of Exile 2'), documents: path.join(home, 'Documents', 'My Games', 'Path of Exile 2') };
  const sent = [];
  const fsx = Object.create(fs);
  if (watchers) fsx.watch = (d, cb) => { const entry = { d, cb, events: [] }; watchers.push(entry); return { on(ev) { entry.events.push(ev); } }; };
  const b = createBuilds({ fs: fsx, os: { homedir: () => home }, dataDir: () => data, documentsDir: () => docs, downloadsDir: () => downloads, now: now === null ? undefined : now, send: (t, d) => sent.push([t, d]) });
  const planner = (which = game) => path.join(roots[which], 'BuildPlanner');
  const put = (name, content, { which = game, mtime } = {}) => {
    fs.mkdirSync(planner(which), { recursive: true });
    const p = path.join(planner(which), name); fs.writeFileSync(p, typeof content === 'string' ? content : JSON.stringify(content));
    if (mtime) fs.utimesSync(p, new Date(mtime), new Date(mtime));
    return p;
  };
  const drop = (name, content, mtime) => { const p = path.join(downloads, name); fs.writeFileSync(p, typeof content === 'string' ? content : JSON.stringify(content)); if (mtime) fs.utimesSync(p, new Date(mtime), new Date(mtime)); return p; };
  return { b, docs, home, downloads, data, roots, planner, put, drop, sent };
}
const BUILD = { name: 'Lich', ascendancy: 'Stormweaver', skills: [], inventory_slots: [], passives: [1, 2, 3] };

test('looksLikeBuild: an object with skills, gear or passives, and an ascendancy or a name', () => {
  const yes = [{ skills: [], name: 'x' }, { inventory_slots: [], ascendancy: 'y' }, { passives: [], name: 'z' }];
  const no = [null, undefined, 5, 'str', [], [1], Object.assign([], { skills: [], name: 'x' }), {}, { skills: [] }, { name: 'x' }, { skills: 'no', name: 'x' }, { passives: {}, ascendancy: 'a' }, { skills: [], name: '', ascendancy: '' }];
  for (const j of yes) assert.equal(looksLikeBuild(j), true, JSON.stringify(j));
  for (const j of no) assert.equal(looksLikeBuild(j), false, JSON.stringify(j));
});

// ── importBuildFile (pure: the folders and the file system are handed in) ─────────────────────────────────────────────────────
const doImport = (roots, fileName, text) => importBuildFile(roots, fileName, text, fs, path);

test('import: a build is written into BuildPlanner as <name>.build, and said to be new', () => {
  const root = dirIn('game'), text = JSON.stringify(BUILD);
  assert.deepEqual(doImport([root], 'My Build.build', text), { ok: true, file: 'My Build', name: 'Lich' });
  assert.equal(fs.readFileSync(path.join(root, 'BuildPlanner', 'My Build.build'), 'utf8'), text);
});

test('import: what is refused, and why', () => {
  const root = dirIn('game');
  assert.match(doImport([root], 'x.build', 'x'.repeat(2e6 + 1)).error, /too big/);
  assert.equal(doImport([root], 'x.build', '2000000'.length && 'x'.repeat(2e6)).ok, false); // exactly 2 MB is read, and is not JSON
  assert.match(doImport([root], 'x.build', '{ nope').error, /could not be read/);
  assert.match(doImport([root], 'x.build', '[1]').error, /does not look like/);
  assert.match(doImport([root], 'x.build', '{"name":"only"}').error, /does not look like/);
  assert.match(doImport([root], 'x.build', undefined).error, /could not be read/);
  assert.match(doImport([path.join(tmp, 'no-such-folder')], 'x.build', JSON.stringify(BUILD)).error, /game\u2019s folder was not found/);
  assert.equal(fs.existsSync(path.join(root, 'BuildPlanner')), false); // nothing was made
});

test('import: a byte order mark at the start is ignored (and kept out of the comparison with what is there)', () => {
  const root = dirIn('game'), text = JSON.stringify(BUILD);
  assert.equal(doImport([root], 'a.build', '\uFEFF' + text).ok, true);
  assert.equal(doImport([root], 'a.build', text).existed, true); // the same build, with or without the mark
  assert.equal(doImport([root], 'a.build', '\uFEFF' + text).existed, true);
});

test('import: the same build again is "existed"; a different one with the same name gets (2), (3)…', () => {
  const root = dirIn('game'), one = JSON.stringify(BUILD), two = JSON.stringify({ ...BUILD, name: 'Other' }), three = JSON.stringify({ ...BUILD, name: 'Third' });
  assert.deepEqual(doImport([root], 'b.build', one), { ok: true, file: 'b', name: 'Lich' });
  assert.deepEqual(doImport([root], 'b.build', one), { ok: true, file: 'b', name: 'Lich', existed: true });
  assert.deepEqual(doImport([root], 'b.build', two), { ok: true, file: 'b (2)', name: 'Other' });
  assert.deepEqual(doImport([root], 'b.build', three), { ok: true, file: 'b (3)', name: 'Third' });
  assert.deepEqual(doImport([root], 'b.build', two), { ok: true, file: 'b (2)', name: 'Other', existed: true });
});

test('import: it stops asking for a free name after 99', () => {
  const root = dirIn('game');
  for (let i = 1; i < 100; i++) assert.equal(doImport([root], 'c.build', JSON.stringify({ ...BUILD, name: 'n' + i })).ok, true);
  assert.deepEqual(doImport([root], 'c.build', JSON.stringify({ ...BUILD, name: 'n100' })), { ok: false, error: 'Too many builds with this name already.' });
  assert.equal(fs.readdirSync(path.join(root, 'BuildPlanner')).length, 99);
});

test('import: the file name is made safe for Windows', () => {
  const root = dirIn('game'), file = (name, build = BUILD) => doImport([root], name, JSON.stringify(build)).file;
  assert.equal(file('C:\\Users\\x\\Downloads\\thing.build'), 'thing'); // only the name, not the folders
  assert.equal(file('a/b/thing2.json'), 'thing2'); // .json too
  assert.equal(file('we<i>rd:na"me?.build'), 'we i rd na me'); // characters Windows does not allow
  assert.equal(file('  too    many   spaces  .build'), 'too many spaces');
  assert.equal(file('con.build'), 'Build con'); // reserved names
  assert.equal(file('NUL.build'), 'Build NUL');
  assert.equal(file('prn.build'), 'Build prn');
  assert.equal(file('aux.build'), 'Build aux');
  for (const n of ['COM1', 'com9', 'LPT1', 'lpt5']) assert.equal(file(n + '.build'), 'Build ' + n); // the numbered ports too
  for (const n of ['com', 'com0', 'com10', 'lpt', 'console', 'comd', 'lptd']) assert.equal(file(n + '.build'), n); // but not names that only look like them
  assert.equal(file('trailing dots...build'), 'trailing dots'); // a name cannot end in a dot or space
  assert.equal(file('ünïcode.build'), 'ünïcode');
  assert.equal(file('', { ...BUILD, name: 'From the name: Lich?' }), 'From the name  Lich'); // no file name: the build's own name (its spaces are not squeezed)
  assert.equal(file('', { skills: [], ascendancy: 'x' }), 'Imported build');
  assert.equal(file('....build', { skills: [], ascendancy: 'x' }), 'Imported build'); // nothing is left of the name
});

test('import: the first place that has the game\'s folder is used', () => {
  const a = dirIn('a'), b = dirIn('b'), c = dirIn('c');
  fs.mkdirSync(path.join(b, 'BuildPlanner'));
  const r = doImport([path.join(tmp, 'nope'), b, c], 'x.build', JSON.stringify(BUILD));
  assert.equal(r.ok, true);
  assert.equal(fs.existsSync(path.join(b, 'BuildPlanner', 'x.build')), true);
  // a folder without BuildPlanner still counts when it exists (the game made it, the planner folder is made now)
  const r2 = doImport([path.join(tmp, 'nope'), a, b], 'y.build', JSON.stringify(BUILD));
  assert.equal(fs.existsSync(path.join(a, 'BuildPlanner', 'y.build')), true);
  assert.equal(r2.ok, true);
});

// ── reading the builds ───────────────────────────────────────────────────────────────────────────────────────────────────────
test('read: no game folder at all', async () => {
  assert.deepEqual((await world({ game: 'docs' }).b.read()), { dir: '', builds: [], active: [] });
});

test('read: the folder is looked for in Documents, then OneDrive\'s Documents, then the home Documents', async () => {
  for (const [place, expected] of [['docs', 'docs'], ['onedrive', 'onedrive'], ['documents', 'documents']]) {
    const w = world({ game: place }); w.put('a.build', BUILD);
    assert.equal((await w.b.read()).dir, w.roots[expected]);
  }
  const w = world({ game: 'onedrive' }); w.put('a.build', BUILD); w.put('b.build', BUILD, { which: 'documents' }); w.put('c.build', BUILD, { which: 'docs' });
  assert.equal((await w.b.read()).dir, w.roots.docs); // the first that has one
  const only = world({ game: 'onedrive' }); fs.mkdirSync(only.roots.documents, { recursive: true }); fs.writeFileSync(path.join(only.roots.documents, 'poe2_production_Config.ini'), 'x'); // the config file counts as the game's folder too
  only.put('a.build', BUILD);
  assert.equal((await only.b.read()).dir, only.roots.onedrive);
  assert.equal((await world({ game: 'docs' }).b.read()).dir, '');
});

test('read: .build files only; files that are too big, not JSON or not a file are skipped', async () => {
  const w = world(); w.put('good.build', BUILD); w.put('GOOD2.BUILD', BUILD); w.put('notes.txt', BUILD); w.put('broken.build', '{ nope'); w.put('big.build', ' '.repeat(2e6 + 10));
  fs.mkdirSync(path.join(w.planner(), 'folder.build'));
  assert.deepEqual((await w.b.read()).builds.map((b) => b.file).sort(), ['GOOD2', 'good']);
});

test('read: a build\'s details, trimmed to what the page shows', async () => {
  const w = world();
  const mtime = 1_700_000_000_000;
  w.put('Lich.build', { name: '  ' + 'N'.repeat(130) + '  ', author: 'A'.repeat(70), link: 'https://maxroll.gg/x', ascendancy: 'S'.repeat(50), passives: [1, 2, 3, 4], skills: [], inventory_slots: [] }, { mtime });
  const b = (await w.b.read()).builds[0];
  assert.deepEqual({ ...b, name: b.name.length }, { file: 'Lich', name: 120, author: 'A'.repeat(60), link: 'https://maxroll.gg/x', asc: 'S'.repeat(40), passives: 4, gear: [], skills: [], time: mtime });
  assert.equal(b.name, 'N'.repeat(120)); // trimmed first, then cut to 120
});

test('read: names, links and counts when the file leaves things out', async () => {
  const w = world();
  w.put('Plain.build', { skills: [] });
  w.put('Http.build', { name: 'x', skills: [], link: 'http://insecure' });
  w.put('Script.build', { name: 'x', skills: [], link: 'javascript:alert(1)' });
  w.put('Weird.build', { name: 'x', skills: 'no', inventory_slots: 'no', passives: 'no' });
  const by = Object.fromEntries((await w.b.read()).builds.map((b) => [b.file, b]));
  assert.equal(by.Plain.name, 'Plain'); // no name: the file's
  assert.deepEqual([by.Plain.author, by.Plain.asc, by.Plain.link, by.Plain.passives], ['', '', '', 0]);
  assert.equal(by.Http.link, ''); assert.equal(by.Script.link, ''); // only https
  assert.deepEqual([by.Weird.passives, by.Weird.gear, by.Weird.skills], [0, [], []]);
});

test('read: the rest of the main process gets a turn between one build file and the next', async () => {
  const w = world();
  for (let i = 0; i < 20; i++) w.put('b' + i + '.build', { ...BUILD, name: 'Build ' + i });
  let turns = 0, running = true;
  const tick = () => { turns++; if (running) setImmediate(tick); };
  setImmediate(tick);
  const got = await w.b.read();
  running = false;
  assert.equal(got.builds.length, 20);
  assert.ok(turns >= 20, 'only ' + turns + ' turns for the rest of the program while 20 builds were read');
});

test('read: newest first', async () => {
  const w = world();
  w.put('old.build', BUILD, { mtime: 1_600_000_000_000 }); w.put('new.build', BUILD, { mtime: 1_700_000_000_000 }); w.put('mid.build', BUILD, { mtime: 1_650_000_000_000 });
  assert.deepEqual((await w.b.read()).builds.map((b) => b.file), ['new', 'mid', 'old']);
});

test('read: gear: the item is the first line of its text (or its unique name), with its picture, level and what the author wants on it', async () => {
  const w = world();
  w.put('G.build', { name: 'g', inventory_slots: [
    { inventory_id: 'Weapon', additional_text: 'Ancient Greatsword\n1. +140 to maximum Life\n  2.  +10% Fire Resistance\n\n', level_interval: [5, 40] },
    { inventory_id: 'Belt', unique_name: 'Headhunter' },
    { additional_text: '', unique_name: 'Headhunter' },
    { inventory_id: 'Ring1', additional_text: 'Ring' }, // a bare name says nothing about which ring
    { inventory_id: 'Ring2', additional_text: 'Keen Ancient Greatsword of the Whale' }, // the base type inside a longer name
    { additional_text: 'L'.repeat(100) + '\n' + Array.from({ length: 15 }, (_, i) => 'mod ' + i).join('\n') },
  ] });
  const gear = (await w.b.read()).builds[0].gear;
  assert.deepEqual(gear[0], { slot: 'Weapon', item: 'Ancient Greatsword', art: 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandSwords/Ancient.webp', req: 33, mods: ['+140 to maximum Life', '+10% Fire Resistance'], from: 5, to: 40 });
  assert.deepEqual(gear[1], { slot: 'Belt', item: 'Headhunter', art: 'https://cdn.poe2db.tw/image/Art/2DItems/Belts/Headhunter.webp', req: 0, mods: [], from: 0, to: 100 });
  assert.equal(gear[2].item, 'Headhunter'); // empty text: the unique name
  assert.deepEqual([gear[3].art, gear[3].req], ['', 0]);
  assert.equal(gear[4].art.endsWith('/Weapons/TwoHandSwords/Ancient.webp'), true);
  assert.equal(gear[4].req, 33);
  assert.equal(gear[5].item.length, 80);
  assert.equal(gear[5].mods.length, 12); // at most 12 lines
  assert.equal(gear[5].slot, '');
});

test('read: a unique item takes its own picture over the base item of the same name; only when it is marked unique', async () => {
  const w = world();
  w.put('U.build', { name: 'u', inventory_slots: [{ additional_text: 'Iron Ring', unique_name: 'Iron Ring' }, { additional_text: 'Iron Ring' }, { additional_text: 'Headhunter' }] });
  const gear = (await w.b.read()).builds[0].gear;
  assert.equal(gear[0].art.endsWith('/Rings/Unique%20Iron.webp'), true); // marked unique: the unique's picture (and spaces are encoded)
  assert.equal(gear[1].art.endsWith('/Rings/Iron%20Ring.webp'), true); // not marked: the base
  assert.equal(gear[2].art.endsWith('/Belts/Headhunter.webp'), true); // only a unique has that name
});

test('read: a base type must be at least 8 letters to be found inside a longer name', async () => {
  const w = world({ art: { bases: { 'iron': 'Short/Iron', 'sapphire': 'Gems/Sapphire' }, uniques: {}, req: { 'iron': 5, 'sapphire': 9 } } });
  w.put('S.build', { name: 's', inventory_slots: [{ additional_text: 'Heavy Iron Thing' }, { additional_text: 'Big Sapphire Thing' }] });
  const gear = (await w.b.read()).builds[0].gear;
  assert.deepEqual([gear[0].art, gear[0].req], ['', 0]); // "iron" is 4 letters
  assert.deepEqual([gear[1].art.endsWith('Gems/Sapphire.webp'), gear[1].req], [true, 9]); // "sapphire" is 8
});

test('read: skills and their supports: gem names and pictures, levels, and the limits (40 skills, 12 supports)', async () => {
  const w = world();
  const skills = [{ id: 'Metadata/Items/Gems/SkillGemFireball', level_interval: [3, 20], support_skills: [{ id: 'Metadata/Items/Gems/SupportGemBrutalityTwo' }, { id: 'Metadata/Items/Gems/UnknownSupportGemThing' }] }];
  for (let i = 0; i < 50; i++) skills.push({ id: 'Metadata/Items/Gems/SkillGemFireball', support_skills: Array.from({ length: 15 }, () => ({ id: 'x' })) });
  w.put('K.build', { name: 'k', skills });
  const got = (await w.b.read()).builds[0].skills;
  assert.equal(got.length, 40);
  assert.deepEqual(got[0], { name: 'Fireball', art: 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/Skill/Fireball.webp', from: 3, to: 20, supports: [
    { name: 'Brutality II', art: 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/Support/Brutality.webp' }, { name: 'Unknown Support Gem Thing', art: '' }] });
  assert.deepEqual([got[1].from, got[1].to, got[1].supports.length], [0, 100, 12]);
});

test('read: a gem the data does not know is named from its id', async () => {
  const w = world();
  w.put('N.build', { name: 'n', skills: [{ id: 'Metadata/Items/Gems/SkillGemVaultingImpact' }, { id: 'Metadata/Items/Gems/UniqueSkillGemFlameWall' }, { id: 'Metadata/Items/Gems/SupportGemBrutalityThree' }, { id: 'Z'.repeat(80) }, {}, { id: null }] });
  assert.deepEqual((await w.b.read()).builds[0].skills.map((s) => s.name), ['Vaulting Impact', 'Flame Wall', 'Brutality Three', 'Z'.repeat(60), '', '']);
});

test('read: without item pictures on disk, names still come out and pictures are empty', async () => {
  const w = world({ art: null });
  w.put('A.build', { name: 'a', inventory_slots: [{ additional_text: 'Ancient Greatsword' }], skills: [{ id: 'Metadata/Items/Gems/SkillGemFireball' }] });
  const b = (await w.b.read()).builds[0];
  assert.deepEqual([b.gear[0].item, b.gear[0].art, b.gear[0].req, b.skills[0].name, b.skills[0].art], ['Ancient Greatsword', '', 0, 'Fireball', '']);
});

test('read: which build each character has picked (from the game\'s config file)', async () => {
  const w = world();
  w.put('Lich.build', BUILD);
  const ini = (v) => fs.writeFileSync(path.join(w.roots.docs, 'poe2_production_Config.ini'), v);
  ini('x=1\nactive_builds=[{"character":"Aria","path":"file:///C:/Users/x/My%20Games/BuildPlanner/Lich.build"},{"character":"","path":"x.build"},{"character":"Borin","path":"BuildPlanner\\\\Other%20One.BUILD"},{"character":"Cass"}]\ny=2\n');
  assert.deepEqual((await w.b.read()).active, [{ character: 'Aria', file: 'Lich' }, { character: 'Borin', file: 'Other One' }, { character: 'Cass', file: '' }]);
  ini('active_builds=not json\n'); assert.deepEqual((await w.b.read()).active, []);
  ini('nothing\n'); assert.deepEqual((await w.b.read()).active, []);
  ini('active_builds=[]\r\n'); assert.deepEqual((await w.b.read()).active, []);
  fs.rmSync(path.join(w.roots.docs, 'poe2_production_Config.ini')); assert.deepEqual((await w.b.read()).active, []);
});

// ── importing, as the ipc handler asks for it ────────────────────────────────────────────────────────────────────────────────
test('importGiven: text sent by the page, a file in Downloads by name, or a file the person picks', async () => {
  const w = world(); fs.mkdirSync(w.roots.docs, { recursive: true }); const text = JSON.stringify(BUILD);
  assert.deepEqual(await w.b.importGiven({ text, name: 'From Page.build' }, async () => null), { ok: true, file: 'From Page', name: 'Lich' });
  w.drop('Dl.build', { ...BUILD, name: 'Downloaded' });
  assert.deepEqual(await w.b.importGiven({ download: 'Dl.build' }, async () => null), { ok: true, file: 'Dl', name: 'Downloaded' });
  const picked = path.join(dirIn('picked'), 'Chosen.build'); fs.writeFileSync(picked, JSON.stringify({ ...BUILD, name: 'Chosen one' }));
  assert.deepEqual(await w.b.importGiven({}, async () => picked), { ok: true, file: 'Chosen', name: 'Chosen one' });
  assert.deepEqual(await w.b.importGiven(undefined, async () => picked), { ok: true, file: 'Chosen', name: 'Chosen one', existed: true });
});

test('importGiven: a name sent along with the text may be missing', async () => {
  const w = world(); fs.mkdirSync(w.roots.docs, { recursive: true });
  assert.equal((await w.b.importGiven({ text: JSON.stringify(BUILD) }, async () => null)).file, 'Lich'); // no name: the build's
  assert.match((await w.b.importGiven({ text: 5 }, async () => null)).error ?? 'picked', /./); // not text: asks for a file instead
});

test('importGiven: only a .build in Downloads, by its name only, up to 2 MB', async () => {
  const w = world(); fs.mkdirSync(w.roots.docs, { recursive: true });
  w.drop('x.zip', BUILD); w.drop('big.build', ' '.repeat(2e6 + 10));
  assert.deepEqual(await w.b.importGiven({ download: 'x.zip' }, async () => null), { ok: false, error: 'That is not a build file.' });
  assert.match((await w.b.importGiven({ download: 'big.build' }, async () => null)).error, /too big/);
  assert.equal((await w.b.importGiven({ download: 'missing.build' }, async () => null)).ok, false);
  w.drop('ok.build', BUILD);
  assert.equal((await w.b.importGiven({ download: '../' + path.basename(w.downloads) + '/ok.build' }, async () => null)).ok, true); // folders in the name are ignored: it is looked up in Downloads
  const outside = path.join(dirIn('outside'), 'sneaky.build'); fs.writeFileSync(outside, JSON.stringify(BUILD));
  assert.equal((await w.b.importGiven({ download: outside }, async () => null)).ok, false); // a full path elsewhere is not read
});

test('importGiven: cancelling the dialog, and a picked file that is too big', async () => {
  const w = world();
  assert.deepEqual(await w.b.importGiven({}, async () => null), { ok: false, canceled: true });
  assert.deepEqual(await w.b.importGiven({}, async () => ''), { ok: false, canceled: true });
  const big = path.join(dirIn('big'), 'big.build'); fs.writeFileSync(big, ' '.repeat(2e6 + 10));
  assert.match((await w.b.importGiven({}, async () => big)).error, /too big/);
  assert.equal((await w.b.importGiven({}, async () => path.join(tmp, 'gone.build'))).ok, false);
  assert.deepEqual(await w.b.importGiven({}, async () => { throw new Error('dialog broke'); }), { ok: false, error: 'dialog broke' });
});

// ── Downloads ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('recentDownloads: .build files that are builds and under 14 days old, newest first, at most 5', () => {
  const now = 1_800_000_000_000, w = world({ now: () => now });
  const ago = (ms) => now - ms;
  w.drop('a.build', { ...BUILD, name: 'A' }, ago(1000));
  w.drop('b.build', { ...BUILD, name: 'B', ascendancy: 'Y'.repeat(50) }, ago(5000));
  w.drop('old.build', BUILD, ago(14 * 864e5)); // exactly 14 days: too old
  w.drop('edge.build', BUILD, ago(14 * 864e5 - 1000));
  w.drop('notabuild.build', { random: 1 }, ago(1000));
  w.drop('broken.build', '{ nope', ago(1000));
  w.drop('c.txt', BUILD, ago(1000));
  w.drop('big.build', ' '.repeat(2e6 + 10), ago(1000));
  fs.mkdirSync(path.join(w.downloads, 'dir.build'));
  const list = w.b.recentDownloads();
  assert.deepEqual(list.map((x) => x.file), ['a.build', 'b.build', 'edge.build']);
  assert.deepEqual(list[1], { file: 'b.build', name: 'B', asc: 'Y'.repeat(40), time: ago(5000) });
  for (let i = 0; i < 8; i++) w.drop('many' + i + '.build', BUILD, ago(100 + i));
  assert.equal(w.b.recentDownloads().length, 5);
  assert.equal(world().b.recentDownloads().length, 0);
});

test('recentDownloads: a name for a build with none, and a Downloads folder that is not there', () => {
  const now = 1_800_000_000_000, w = world({ now: () => now });
  w.drop('Nameless.build', { skills: [], ascendancy: 'x' }, now - 1000);
  assert.equal(w.b.recentDownloads()[0].name, 'Nameless');
  fs.rmSync(w.downloads, { recursive: true });
  assert.deepEqual(w.b.recentDownloads(), []);
});

// watching Downloads: timers are the test's, so it can say when the 1.2 seconds are up
function withTimers(fn) {
  return async () => {
    const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout }, pending = new Map();
    let id = 0;
    globalThis.setTimeout = (f, ms) => { pending.set(++id, { f, ms }); return id; };
    globalThis.clearTimeout = (h) => { pending.delete(h); };
    try { await fn({ pending, run: () => { const all = [...pending.values()]; pending.clear(); all.forEach((t) => t.f()); } }); } finally { globalThis.setTimeout = real.set; globalThis.clearTimeout = real.clear; }
  };
}

test('watchDownloads: a build that has just arrived is announced once, after a pause', withTimers(({ pending, run }) => {
  const now = 1_800_000_000_000, watchers = [], w = world({ now: () => now, watchers });
  w.b.watchDownloads();
  assert.equal(watchers.length, 1); assert.equal(watchers[0].d, w.downloads);
  w.drop('New.build', { ...BUILD, name: 'Fresh' }, now - 2000);
  watchers[0].cb('rename', 'New.build'); watchers[0].cb('change', 'New.build'); // a browser writes more than once
  assert.equal(pending.size, 1); assert.equal([...pending.values()][0].ms, 1200);
  assert.deepEqual(w.sent, []);
  run();
  assert.deepEqual(w.sent, [['build-found', { file: 'New.build', name: 'Fresh', asc: 'Stormweaver', time: now - 2000 }]]);
  watchers[0].cb('change', 'New.build'); run();
  assert.equal(w.sent.length, 1); // the same file, the same time: not announced again
  w.drop('New.build', { ...BUILD, name: 'Fresh' }, now - 1000); // saved again later
  watchers[0].cb('change', 'New.build'); run();
  assert.equal(w.sent.length, 2);
}));

test('watchDownloads: what is not announced', withTimers(({ pending, run }) => {
  const now = 1_800_000_000_000, watchers = [], w = world({ now: () => now, watchers });
  w.b.watchDownloads();
  w.drop('Old.build', BUILD, now - 60000); // a minute old: not "just arrived"
  w.drop('Fine.build', BUILD, now - 59999);
  w.drop('Not.build', { random: 1 }, now - 1000);
  w.drop('temp.crdownload', BUILD, now - 1000);
  for (const name of ['Old.build', 'Not.build', 'temp.crdownload', 'ghost.build', null, '']) watchers[0].cb('change', name);
  assert.equal(pending.size, 3); // only .build names get a timer (Old, Not, ghost)
  run();
  assert.deepEqual(w.sent, []);
  watchers[0].cb('change', 'Fine.build'); run();
  assert.deepEqual(w.sent.map((s) => s[1].file), ['Fine.build']);
}));

test('watchDownloads: a Downloads folder that cannot be watched is not a problem', () => {
  const w = world();
  const bad = createBuilds({ fs: { ...fs, watch: () => { throw new Error('ENOENT'); } }, os, dataDir: () => w.data, documentsDir: () => w.docs, downloadsDir: () => w.downloads });
  assert.doesNotThrow(() => bad.watchDownloads());
});

test('watchDownloads: without a way to tell the page, nothing breaks', withTimers(({ run }) => {
  const now = 1_800_000_000_000, watchers = [], w = world({ now: () => now, watchers });
  const quiet = createBuilds({ fs: { ...fs, watch: (d, cb) => { watchers.push({ d, cb }); return { on() {} }; } }, os, dataDir: () => w.data, documentsDir: () => w.docs, downloadsDir: () => w.downloads, now: () => now });
  quiet.watchDownloads();
  w.drop('Q.build', BUILD, now - 1000);
  watchers.at(-1).cb('change', 'Q.build');
  assert.doesNotThrow(() => run());
}));

test('with the real clock, "just arrived" means the last minute', withTimers(({ run }) => {
  const watchers = [], w = world({ watchers, now: null }); // no clock handed in
  w.b.watchDownloads();
  w.drop('Now.build', BUILD, Date.now() - 1000);
  w.drop('Then.build', BUILD, Date.now() - 5 * 60000);
  watchers[0].cb('change', 'Now.build'); watchers[0].cb('change', 'Then.build'); run();
  assert.deepEqual(w.sent.map((s) => s[1].file), ['Now.build']);
}));

// ── the edges the first tests did not reach ──────────────────────────────────────────────────────────────────────────────────
const padded = (obj, size) => { const t = JSON.stringify(obj); return t + ' '.repeat(size - t.length); }; // valid JSON of exactly this many characters

test('item pictures and levels: a bare slot name ("Ring") is not looked up, even when a base item has that name', async () => {
  const w = world();
  w.put('Gen.build', { name: 'g', inventory_slots: [{ additional_text: 'Ring' }, { additional_text: 'ring' }, { additional_text: 'RING ' }] });
  for (const g of (await w.b.read()).builds[0].gear) assert.deepEqual([g.art, g.req], ['', 0]);
  const x = world();
  x.put('Gen2.build', { name: 'g', inventory_slots: [{ additional_text: 'Boots' }, { additional_text: 'Amulet' }, { additional_text: 'Body Armour' }] });
  assert.deepEqual((await x.b.read()).builds[0].gear.map((g) => g.art), ['', '', '']);
});

test('item levels: a base item is found by its whole name, however short', async () => {
  const w = world();
  w.put('R.build', { name: 'r', inventory_slots: [{ additional_text: 'Sabre' }, { additional_text: 'Ancient Greatsword' }] });
  assert.deepEqual((await w.b.read()).builds[0].gear.map((g) => g.req), [7, 33]);
});

test('item pictures: found inside a longer name from 8 letters up; the longest base inside the name wins; the first of equals', async () => {
  const w = world();
  w.put('P.build', { name: 'p', inventory_slots: [{ additional_text: 'Big sevench Thing' }, { additional_text: 'Big Sapphire Ring of Haste' }, { additional_text: 'xx abcdefgh and ijklmnop xx' }, { additional_text: 'Keen Ancient Greatsword of Haste' }] });
  const gear = (await w.b.read()).builds[0].gear;
  assert.deepEqual([gear[0].art, gear[0].req], ['', 0]); // "sevench" is 7 letters
  assert.equal(gear[1].art.endsWith('/Rings/Sapphire.webp'), true);
  assert.equal(gear[2].art.endsWith('/Eq/First.webp'), true); // two of the same length: the first in the data
  assert.equal(gear[2].req, 3);
  assert.equal(gear[3].art.endsWith('/Weapons/TwoHandSwords/Ancient.webp'), true); // "ancient greatsword" beats "greatsword"
  assert.equal(gear[3].req, 33);
});

test('gems: a picture whose path has spaces is written with %20', async () => {
  const w = world();
  w.put('G.build', { name: 'g', skills: [{ id: 'Metadata/Items/Gems/SupportGemBrutalForce' }] });
  assert.equal((await w.b.read()).builds[0].skills[0].art, 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/Support/Brutal%20Force.webp');
});

test('gear: the first line of the item\'s text is its name, before the unique name; mod lines are cut at 120 characters', async () => {
  const w = world();
  w.put('M.build', { name: 'm', inventory_slots: [{ additional_text: 'Ancient Greatsword\n1. ' + 'm'.repeat(150), unique_name: 'Headhunter' }] });
  const g = (await w.b.read()).builds[0].gear[0];
  assert.equal(g.item, 'Ancient Greatsword');
  assert.deepEqual(g.mods, ['m'.repeat(120)]);
});

test('read: a folder with only the game\'s config file is the game\'s folder (no builds yet, but who has picked what)', async () => {
  const w = world();
  fs.mkdirSync(w.roots.docs, { recursive: true });
  fs.writeFileSync(path.join(w.roots.docs, 'poe2_production_Config.ini'), 'active_builds=[{"character":"Aria","path":"x/Lich.build"}]\n');
  assert.deepEqual((await w.b.read()), { dir: w.roots.docs, builds: [], active: [{ character: 'Aria', file: 'Lich' }] });
});

test('read: a build file is read up to 2,000,000 bytes, not a byte more', async () => {
  const w = world();
  w.put('exact.build', padded(BUILD, 2e6)); w.put('over.build', padded(BUILD, 2e6 + 1));
  assert.deepEqual((await w.b.read()).builds.map((b) => b.file), ['exact']);
});

test('import: a build of exactly 2,000,000 characters is taken, one more is not', () => {
  const root = dirIn('game');
  assert.equal(doImport([root], 'a.build', padded(BUILD, 2e6)).ok, true);
  assert.match(doImport([root], 'a.build', padded(BUILD, 2e6 + 1)).error, /too big/);
});

test('import: a build that is already there with a byte order mark (the game or another tool wrote it) is recognised', () => {
  const root = dirIn('game'), text = JSON.stringify(BUILD);
  fs.mkdirSync(path.join(root, 'BuildPlanner'));
  fs.writeFileSync(path.join(root, 'BuildPlanner', 'z.build'), '\uFEFF' + text);
  assert.deepEqual(doImport([root], 'z.build', text), { ok: true, file: 'z', name: 'Lich', existed: true });
  assert.equal(fs.readdirSync(path.join(root, 'BuildPlanner')).length, 1);
});

test('importGiven: Downloads is read by the name\'s last part only, and a file of exactly 2,000,000 bytes is taken', async () => {
  const w = world(); fs.mkdirSync(w.roots.docs, { recursive: true });
  const sibling = path.join(w.downloads, '..', 'other'); fs.mkdirSync(sibling, { recursive: true });
  fs.writeFileSync(path.join(sibling, 'elsewhere.build'), JSON.stringify(BUILD));
  assert.equal((await w.b.importGiven({ download: '../other/elsewhere.build' }, async () => null)).ok, false); // not in Downloads
  w.drop('exact.build', padded(BUILD, 2e6)); w.drop('over.build', padded(BUILD, 2e6 + 1));
  assert.equal((await w.b.importGiven({ download: 'exact.build' }, async () => null)).ok, true);
  assert.match((await w.b.importGiven({ download: 'over.build' }, async () => null)).error, /too big/);
  const exact = path.join(dirIn('p'), 'exact2.build'); fs.writeFileSync(exact, padded({ ...BUILD, name: 'Two' }, 2e6));
  assert.equal((await w.b.importGiven({}, async () => exact)).ok, true); // a picked file too
});

test('importGiven: text that is an empty string is still text (it is refused as unreadable, the dialog is not opened)', async () => {
  const w = world(); fs.mkdirSync(w.roots.docs, { recursive: true });
  let asked = false;
  const r = await w.b.importGiven({ text: '', name: 'x.build' }, async () => { asked = true; return null; });
  assert.equal(asked, false);
  assert.match(r.error, /could not be read/);
});

test('recentDownloads: a build of exactly 2,000,000 bytes is listed, one more is not; a byte order mark is fine', () => {
  const now = 1_800_000_000_000, w = world({ now: () => now });
  w.drop('exact.build', padded(BUILD, 2e6), now - 1000); w.drop('over.build', padded(BUILD, 2e6 + 1), now - 1000);
  w.drop('bom.build', '\uFEFF' + JSON.stringify(BUILD), now - 2000);
  assert.deepEqual(w.b.recentDownloads().map((b) => b.file), ['exact.build', 'bom.build']);
});

test('watchDownloads: it listens for errors from the folder watcher, so one cannot stop the app', () => {
  const watchers = [], w = world({ watchers });
  w.b.watchDownloads();
  assert.deepEqual(watchers[0].events, ['error']);
});
