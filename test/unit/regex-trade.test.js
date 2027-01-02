// The Waystones page's marks as a search on the trade site (features/regex/trade.js): − mods left out, + mods required, minimums applied.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const data = require('../../data/waystones.json');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'regex', 'trade.js')).href);
const groups = data.waystone.groups;

// the trade site's explicit stats: every mod of the page but the curses' "cooldown" one, as the site words them
const explicit = groups.flatMap((g) => g.options.flatMap((o) => String(o.text || '').split('\n').filter((line) => line && !/Cooldown/.test(line)).map((text) => ({ text }))))
  .filter((e, i, a) => a.findIndex((x) => x.text === e.text) === i).map((e, i) => ({ ...e, id: 'explicit.stat_' + i }));
const idOf = (text) => explicit.find((e) => e.text === text).id;

// marks by button name; mark: 'no' rules out, true looks for, a minimum is picked by its label
function marks(list) {
  const sel = {};
  for (const [name, state] of list) {
    groups.forEach((g, gi) => g.options.forEach((o, oi) => { if (o.label === name && (g.use !== 'min' || state === g.name)) sel[gi + ':' + oi] = g.use === 'min' ? true : state; }));
  }
  return sel;
}

test('mods marked − are left out, mods marked + are required', async () => {
  const { tradeQuery } = await load();
  const { query, left, asked } = tradeQuery(groups, marks([['Extra fire', 'no'], ['Poison', 'no'], ['Enfeeble curse', true]]), explicit);
  const stats = query.query.stats;
  assert.equal(stats[0].type, 'and');
  assert.equal(stats[1].type, 'not');
  assert.deepEqual(stats[1].filters.map((f) => f.id).sort(), [idOf('Monsters deal #% of Damage as Extra Fire'), idOf('Monsters have #% chance to Poison on Hit')].sort());
  assert.equal(stats[0].filters.length, 1);
  assert.deepEqual(left, []);
  assert.equal(asked, 3);
  assert.equal(query.query.filters.type_filters.filters.category.option, 'map.waystone');
});

test('a picked minimum is the site’s own filter; a mod the site does not know is said, not guessed', async () => {
  const { tradeQuery } = await load();
  const sel = marks([['100%+', 'Waystone drop chance'], ['20%+', 'Pack size'], ['Slower cooldowns', 'no'], ['Delirious', 'no'], ['Corrupted', 'no']]);
  sel.custom = 'something';
  const { query, left } = tradeQuery(groups, sel, explicit);
  assert.deepEqual(query.query.filters.map_filters.filters, { map_bonus: { min: 100 }, map_packsize: { min: 20 } });
  assert.deepEqual(query.query.filters.misc_filters.filters, { corrupted: { option: 'false' } });
  assert.deepEqual(left.sort(), ['Delirious', 'Slower cooldowns', 'your own terms']);
});

test('nothing marked asks for nothing; a mod of two lines is left out by both', async () => {
  const { tradeQuery } = await load();
  assert.equal(tradeQuery(groups, {}, explicit).asked, 0);
  const { query } = tradeQuery(groups, marks([['Critical hits', 'no']]), explicit);
  assert.equal(query.query.stats[1].filters.length, 2);
});

test('with a limit the mods that matter most stay: required, then red, then amber, then the rest', async () => {
  const { tradeQuery } = await load();
  const idFor = (label) => idOf(groups.flatMap((g) => g.options).find((o) => o.label === label).text.split('\n')[0]);
  const sel = marks([['Extra fire', 'no'], ['Player max resistances', 'no'], ['More life', 'no'], ['Poison', 'no'], ['Enfeeble curse', true]]);
  assert.equal(tradeQuery(groups, sel, explicit).total, 5);
  const some = tradeQuery(groups, sel, explicit, 3);
  const kept = some.query.query.stats.flatMap((s) => s.filters.map((f) => f.id)).sort();
  assert.deepEqual(kept, [idFor('Enfeeble curse'), idFor('Player max resistances'), idFor('Extra fire')].sort());
  assert.deepEqual(some.left, ['Poison (too many for the site)', 'More life (too many for the site)']);
  const key = (label) => groups.flatMap((g, gi) => g.options.map((o, oi) => [o.label, gi + ':' + oi])).find(([l]) => l === label)[1];
  assert.deepEqual(some.unsent.sort(), [key('Poison'), key('More life')].sort(), 'the buttons left out are named, so the page can draw them dashed');
});

test('a search the site calls too complex is tried again with fewer mods until one is taken', async () => {
  const { fitSearch } = await load();
  const asked = [];
  const build = (n) => ({ query: n, left: [] });
  const ask = async (n) => { asked.push(n); return n <= 11 ? { ok: true, total: 3, url: 'u' } : { ok: false, error: 'Query is too complex. Please reduce the amount of filters used.' }; };
  const { found } = await fitSearch(20, build, ask);
  assert.equal(found.built.query, 11, 'the most that fits');
  assert.ok(asked.length <= 6);
  const none = await fitSearch(5, build, async () => ({ ok: false, error: 'Query is too complex.' }));
  assert.equal(none.found, null);
  const other = await fitSearch(5, build, async () => ({ ok: false, error: 'Rate limit exceeded' }));
  assert.equal(other.error, 'Rate limit exceeded', 'another error stops at once');
  assert.equal((await fitSearch(5, build, async () => ({ ok: true, url: 'u' }))).found.built.query, 5, 'all fit: one search');
});

test('the filters a marking uses are counted, and past what the site takes without a login it says so', async () => {
  const { filterCount, FREE_FILTERS } = await load();
  const { pageHtml } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'regex', 'maps.js')).href);
  assert.equal(FREE_FILTERS, 12);
  assert.equal(filterCount(groups, {}), 0);
  // a mod each, a mod of two lines is two, a minimum and Corrupted one each; a mark the site cannot search uses none
  assert.equal(filterCount(groups, marks([['Extra fire', 'no'], ['Critical hits', 'no'], ['100%+', 'Waystone drop chance'], ['Corrupted', 'no'], ['Delirious', 'no'], ['Slower cooldowns', 'no']])), 5);
  assert.ok(!pageHtml('waystone', groups, {}).includes('rxcount'), 'nothing marked: no count');
  assert.ok(pageHtml('waystone', groups, marks([['Extra fire', 'no']])).includes('1 / 12 filters</span>'));
  const many = marks(groups.filter((g) => g.use === 'avoid' && g.name !== 'State').flatMap((g) => g.options.map((o) => [o.label, 'no'])));
  assert.ok(filterCount(groups, many) > 12);
  assert.match(pageHtml('waystone', groups, many), /class="rxcount over"[^>]*>\d+ \/ 12 filters · log in on the trade site for the rest/);
});
