// The Money guide's rules and its waystone price lookup, run here with no page: the lookup is given a fake api, store and clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (f) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'money', f)).href);

// ── progress.js ──
const plays = [
  { id: 'a', steps: [{}, {}, {}], quiz: [{}, {}], items: [{ name: 'Chaos Orb' }, { name: 'Divine Orb' }] },
  { id: 'b', steps: [{}], glance: { effort: 'Quick' } },
  { id: 'c', steps: [] },
];
const state = (o = {}) => ({ status: {}, steps: {}, quiz: {}, log: [], stash: {}, ...o });

test('prog counts the steps ticked, finished needs all of them (and at least one step)', async () => {
  const p = await load('progress.js');
  assert.deepEqual(p.prog(state(), plays[0]), { d: 0, n: 3 });
  assert.deepEqual(p.prog(state({ steps: { 'a:0': true, 'a:2': true, 'b:0': true } }), plays[0]), { d: 2, n: 3 });
  assert.equal(p.finished(state({ steps: { 'a:0': true, 'a:1': true, 'a:2': true } }), plays[0]), true);
  assert.equal(p.finished(state({ steps: { 'a:0': true } }), plays[0]), false);
  assert.equal(p.finished(state(), plays[2]), false); // a way with no steps is never "finished"
});

test('learned needs every question answered, firstOpenQ is the first one not answered', async () => {
  const p = await load('progress.js');
  assert.equal(p.learned(state({ quiz: { 'a:0': true } }), plays[0]), false);
  assert.equal(p.learned(state({ quiz: { 'a:0': true, 'a:1': true } }), plays[0]), true);
  assert.equal(p.learned(state(), plays[1]), false); // no quiz: nothing to have learned
  assert.equal(p.firstOpenQ(state({ quiz: { 'a:0': true } }), plays[0]), 1);
  assert.equal(p.firstOpenQ(state({ quiz: { 'a:0': true, 'a:1': true } }), plays[0]), 0); // all done: back to the first
  assert.equal(p.firstOpenQ(state(), null), 0);
});

test('skipped, and next: one started, else a quick one, else the first; never a skipped or finished one', async () => {
  const p = await load('progress.js');
  assert.equal(p.skipped(state({ status: { a: 'skip' } }), plays[0]), true);
  assert.equal(p.skipped(state({ status: { a: 'try' } }), plays[0]), false);
  assert.equal(p.next(state(), plays).id, 'b'); // nothing started: the Quick one comes first
  assert.equal(p.next(state({ steps: { 'a:0': true } }), plays).id, 'a'); // one started wins
  assert.equal(p.next(state({ status: { b: 'skip' } }), plays).id, 'a');
  assert.equal(p.next(state({ steps: { 'b:0': true }, status: { a: 'skip' } }), plays).id, 'c'); // b is finished, a is skipped
  assert.equal(p.next(state({ status: { a: 'skip', b: 'skip', c: 'skip' } }), plays), null);
});

test('earned adds up what was logged, for one way and/or since a time', async () => {
  const p = await load('progress.js');
  const st = state({ log: [{ id: 'a', t: 100, div: 1.5 }, { id: 'b', t: 200, div: 2 }, { id: 'a', t: 300, div: 0.5 }] });
  assert.equal(p.earned(st), 4);
  assert.equal(p.earned(st, 'a'), 2);
  assert.equal(p.earned(st, 'a', 300), 0.5);
  assert.equal(p.earned(st, null, 200), 2.5);
});

test('stashOf values what you say you have at today\'s price, and skips what has no price', async () => {
  const p = await load('progress.js');
  const rows = { 'Chaos Orb': { v: 0.02 }, 'Divine Orb': null };
  const st = state({ stash: { 'a|0': 10, 'a|1': 3 } });
  assert.ok(Math.abs(p.stashOf(st, plays[0], (n) => rows[n]) - 0.2) < 1e-9);
  assert.equal(p.stashOf(state(), plays[0], (n) => rows[n]), 0);
});

// ── text.js ──
test('mmss and rich', async () => {
  const t = await load('text.js');
  assert.equal(t.mmss(0), '0:00');
  assert.equal(t.mmss(65), '1:05');
  assert.equal(t.mmss(3600), '60:00');
  assert.equal(t.rich('a **b** [[Chaos]] <i>'), 'a <b>b</b> <a href="#" class="moterm" data-term="Chaos">Chaos</a> &lt;i&gt;');
});

// ── waystones.js ──
const clock = (t = 1_000_000) => { const c = { now: () => t }; c.advance = (ms) => { t += ms; }; return c; };
const memoryStore = (init = {}) => { const m = new Map(Object.entries(init)); return { get: (k, d) => (m.has(k) ? m.get(k) : d), set: (k, v) => m.set(k, v), m }; };
// rates: how many of each currency one Divine is worth; "exalted" 100, "chaos" 50 → a chaos is two exalted
const prices = (rates = { exalted: 100, chaos: 50 }) => ({ rates, rateOf: (id) => rates[id] || 0 });
const listing = (amount, currency = 'exalted', icon = '') => ({ price: { amount, currency }, icon });
const tierOf = (q) => q.query.filters.map_filters.filters.map_tier.min;

function lookup(extra = {}) {
  const searched = [], events = [];
  const api = {
    priceLeague: async () => 'Test League',
    priceSearch: async (q, league) => { searched.push([tierOf(q), league]); return extra.answer ? extra.answer(tierOf(q)) : { ok: true, total: 40, listings: [listing(10), listing(12), listing(14), listing(16), listing(18), listing(99)] }; },
    ...extra.api,
  };
  const c = extra.clock || clock(), s = extra.store || memoryStore(), p = extra.prices || prices();
  return load('waystones.js').then((m) => ({ m, c, s, p, searched, events, ws: m.createWaystoneLookup({ api, store: s, clock: c, prices: p, onProgress: () => events.push('progress'), onDone: () => events.push('done') }) }));
}

test('a lookup asks for the eight tiers, highest first, in the league the app is in', async () => {
  const { ws, searched } = await lookup();
  await ws.load();
  assert.deepEqual(searched.map((x) => x[0]), [16, 15, 14, 13, 12, 11, 10, 9]);
  assert.ok(searched.every((x) => x[1] === 'Test League'));
});

test('the price of a tier is the middle of its five cheapest listings, in Exalted', async () => {
  const { ws } = await lookup();
  await ws.load();
  assert.equal(ws.data.rows.length, 8);
  assert.equal(ws.data.rows[0].t, 16);
  assert.equal(ws.data.rows[0].ex, 14); // 10 12 14 16 18 (the sixth, 99, is not one of the five cheapest)
  assert.equal(ws.data.rows[0].n, 40);
});

test('listings in another currency are turned into Exalted, the cheapest first', async () => {
  const { ws } = await lookup({ answer: () => ({ ok: true, total: 3, listings: [listing(30), listing(5, 'chaos'), listing(8, 'chaos')] }) }); // 30 ex, 10 ex, 16 ex
  await ws.load();
  assert.equal(ws.data.rows[0].ex, 16);
  assert.equal(ws.toEx({ amount: 5, currency: 'chaos' }), 10);
  assert.equal(ws.toEx({ amount: 0, currency: 'exalted' }), null);
  assert.equal(ws.toEx({ amount: 5, currency: 'unknown' }), null);
  assert.equal(ws.toEx(null), null);
});

test('the answer is kept (saved), the callbacks fire, and the run is over', async () => {
  const { ws, s, c, events } = await lookup();
  assert.equal(ws.run, null);
  const p = ws.load();
  assert.deepEqual(ws.run, { t: 16, n: 0 });
  await p;
  assert.equal(ws.run, null);
  assert.equal(ws.err, '');
  assert.deepEqual(s.m.get('moneyWaystones'), ws.data);
  assert.equal(ws.data.at, c.now());
  assert.equal(events.filter((e) => e === 'done').length, 1);
  assert.equal(events[events.length - 1], 'done');
  assert.ok(events.filter((e) => e === 'progress').length >= 9); // once at the start, then once for each tier
});

test('a second load while one is running does nothing', async () => {
  const { ws, searched } = await lookup();
  await Promise.all([ws.load(), ws.load()]);
  assert.equal(searched.length, 8);
});

test('when the site limits the requests the lookup stops, and what it has so far is kept', async () => {
  let calls = 0;
  const { ws } = await lookup({ answer: () => (++calls <= 2 ? { ok: true, total: 5, listings: [listing(10)] } : { ok: false, error: 'rate limited', limited: true }) });
  await ws.load();
  assert.equal(calls, 3);
  assert.equal(ws.data.rows.length, 2);
  assert.equal(ws.err, ''); // some tiers did come back: the page shows them, not an error
});

test('limited on the very first search: no data, and the error is what the page says', async () => {
  const { ws } = await lookup({ answer: () => ({ ok: false, error: 'rate limited', limited: true }) });
  await ws.load();
  assert.equal(ws.data, null);
  assert.equal(ws.err, 'rate limited');
});

test('a tier with no answer is skipped, and with nothing at all the failure time is set instead of data', async () => {
  const { ws, c, s } = await lookup({ answer: () => ({ ok: false, error: 'nope' }) });
  await ws.load();
  assert.equal(ws.data, null);
  assert.equal(ws.err, 'nope');
  assert.equal(ws.failAt, c.now());
  assert.equal(s.m.has('moneyWaystones'), false);
});

test('an api that throws is an error message, not a crash', async () => {
  const { ws } = await lookup({ api: { priceLeague: async () => { throw new Error('offline'); } } });
  await ws.load();
  assert.equal(ws.err, 'offline');
  assert.equal(ws.run, null);
});

test('ensure: asks when there is no answer, not when it is under an hour old, again after an hour', async () => {
  const { ws, c, searched } = await lookup();
  ws.ensure(); await ws.load(); // (ensure started a run; load waits for / ignores it)
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  const first = searched.length;
  assert.ok(first >= 8);
  c.advance(59 * 60000); ws.ensure(); await new Promise((r) => setImmediate(r));
  assert.equal(searched.length, first); // 59 minutes: still fresh
  c.advance(2 * 60000); ws.ensure(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(searched.length, first + 8); // 61 minutes: asked again
});

test('ensure: after a failed try it waits ten minutes, and without rates it does not ask at all', async () => {
  const { ws, c, searched } = await lookup({ answer: () => ({ ok: false, error: 'x' }) });
  ws.ensure(); await new Promise((r) => setTimeout(r, 5));
  const first = searched.length;
  assert.equal(first, 8);
  c.advance(9 * 60000); ws.ensure(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(searched.length, first); // 9 minutes after the failure: not yet
  c.advance(2 * 60000); ws.ensure(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(searched.length, first * 2); // 11 minutes: again
  const none = await lookup({ prices: { rates: null, rateOf: () => 0 } });
  none.ws.ensure(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(none.searched.length, 0);
});

test('the answer saved last time is read when the lookup starts', async () => {
  const saved = { at: 999, rows: [{ t: 16, ex: 5, n: 1, icon: '' }] };
  const { ws } = await lookup({ store: memoryStore({ moneyWaystones: saved }) });
  assert.deepEqual(ws.data, saved);
});
