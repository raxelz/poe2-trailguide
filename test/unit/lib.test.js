// The small modules in renderer/lib are plain code: they run here, in Node, with no page.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (f) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'lib', f)).href);

test('esc turns the characters HTML cares about into text, and null into nothing', async () => {
  const { esc } = await load('dom.js');
  assert.equal(esc('<b class="x">Tom & \'Jerry\'</b>'), '&lt;b class=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/b&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(0), '0');
});

test('store keeps values as JSON, gives the default when there is nothing or it is broken', async () => {
  const { createStore } = await load('store.js');
  const mem = new Map();
  const fake = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
  const s = createStore(() => fake);
  assert.equal(s.get('a', 'fallback'), 'fallback');
  s.set('a', { n: 1, list: [1, 2] });
  assert.deepEqual(s.get('a'), { n: 1, list: [1, 2] });
  assert.equal(mem.get('a'), '{"n":1,"list":[1,2]}');
  mem.set('bad', '{not json');
  assert.equal(s.get('bad', 'fallback'), 'fallback');
  s.set('zero', 0);
  assert.equal(s.get('zero', 5), 0); // a saved falsy value is not a missing one
});

test('store does not throw when the storage is not there or is full', async () => {
  const { createStore } = await load('store.js');
  const broken = createStore(() => { throw new Error('no storage'); });
  assert.equal(broken.get('a', 7), 7);
  assert.doesNotThrow(() => broken.set('a', 1));
  const full = createStore(() => ({ getItem: () => null, setItem: () => { throw new Error('quota'); } }));
  assert.doesNotThrow(() => full.set('a', 1));
});

test('iconUrl sends pictures through the app cache, and leaves the cached and inline ones alone', async () => {
  const { iconUrl } = await load('icons.js');
  assert.equal(iconUrl(''), '');
  assert.equal(iconUrl(null), '');
  assert.equal(iconUrl('data:image/png;base64,AA=='), 'data:image/png;base64,AA==');
  assert.equal(iconUrl('p4icon://i/?u=x'), 'p4icon://i/?u=x');
  assert.equal(iconUrl('https://assets.poe.ninja/a b.webp'), 'p4icon://i/?u=' + encodeURIComponent('https://assets.poe.ninja/a b.webp'));
  assert.equal(iconUrl('/gen/image/x.png'), 'p4icon://i/?u=' + encodeURIComponent('https://web.poecdn.com/gen/image/x.png'));
  assert.equal(iconUrl('gen/image/x.png'), 'p4icon://i/?u=' + encodeURIComponent('https://web.poecdn.com/gen/image/x.png'));
});

test('initials gives up to two capitals, without "Orb of" and "The"', async () => {
  const { initials } = await load('icons.js');
  assert.equal(initials('Orb of Alchemy'), 'A');
  assert.equal(initials('The Mirror of Kalandra'), 'MO');
  assert.equal(initials('divine'), 'D');
  assert.equal(initials(''), '?');
  assert.equal(initials(null), '?');
});

test('iconHtml is a picture when there is a url, a lettered badge when there is not, and always escaped', async () => {
  const { iconHtml } = await load('icons.js');
  assert.equal(iconHtml('', 'Divine Orb', 'ui'), '<span class="ph ui">DO</span>');
  assert.equal(iconHtml('https://x/y.png', 'A "b"', 'c'), '<img class="c" src="p4icon://i/?u=' + encodeURIComponent('https://x/y.png').replace(/&/g, '&amp;') + '" data-name="A &quot;b&quot;" alt="" loading="lazy">');
});

test('the drawn pictures exist', async () => {
  const art = await load('art.js');
  assert.deepEqual(Object.keys(art.RES_ICONS).sort(), ['chaos', 'cold', 'fire', 'lightning', 'physical']);
  assert.ok(art.finaleArt({ finale: 'laurel' }).includes('<svg'));
  assert.equal(art.finaleArt({ finale: 'nonsense' }), art.FINALE_ARTS.laurel); // an unknown name gives the laurel
  assert.ok(art.TICK_ICON.includes('tickme'));
});

test('the tab registry opens a tab with what it was registered with, and ignores tabs it does not know', async () => {
  const { createTabRegistry } = await load('tabs.js');
  const seen = [], tabs = createTabRegistry();
  tabs.register('a', { show: (ctx) => { seen.push(['a', ctx]); return 'shown'; } });
  tabs.register('plain', {});
  assert.equal(tabs.show('a', { again: true }), 'shown');
  assert.deepEqual(seen, [['a', { again: true }]]);
  assert.equal(tabs.show('a'), 'shown');
  assert.deepEqual(seen[1], ['a', {}]); // no context given: an empty one
  assert.equal(tabs.show('plain'), undefined); // registered without show
  assert.equal(tabs.show('nope'), undefined); // not registered
  assert.equal(tabs.has('a'), true);
  assert.equal(tabs.has('nope'), false);
});

test('the refresh timer refreshes only the open tab, and only one that has something to refresh', async () => {
  const { createTabRegistry } = await load('tabs.js');
  const hit = [], tabs = createTabRegistry();
  tabs.register('prices', { freshen: () => hit.push('prices') });
  tabs.register('money', { freshen: () => hit.push('money') });
  tabs.register('character', { show() {} }); // nothing to refresh
  assert.equal(tabs.freshen((id) => id === 'money'), 'money');
  assert.deepEqual(hit, ['money']);
  assert.equal(tabs.freshen((id) => id === 'character'), ''); // open, but nothing to refresh
  assert.equal(tabs.freshen(() => false), '');
  assert.equal(tabs.freshen((id) => id === 'unknown'), '');
  assert.deepEqual(hit, ['money']);
});
