const test = require('node:test');
const assert = require('node:assert/strict');
const createLimiter = require('../../ratelimit.js');
const golden = require('./golden.js');

const clock = (t = 1_000_000) => { const c = () => t; c.advance = (ms) => { t += ms; }; return c; };

test('a new limiter lets the first requests through', () => {
  const now = clock(), l = createLimiter(now);
  assert.equal(l.wait('search'), 0);
});

test('it stays one below the default limit (5 in 10 s): the 5th request in a burst has to wait', () => {
  const now = clock(), l = createLimiter(now);
  const waits = [];
  for (let i = 0; i < 6; i++) { waits.push(l.wait('search')); l.start('search'); now.advance(100); }
  golden('ratelimit-burst-waits', waits);
});

test('kinds are counted apart', () => {
  const now = clock(), l = createLimiter(now);
  for (let i = 0; i < 10; i++) l.start('search');
  assert.ok(l.wait('search') > 0);
  assert.equal(l.wait('fetch'), 0);
});

test('it learns the rules and a ban from the answer headers', () => {
  const now = clock(), l = createLimiter(now);
  l.note('search', { 'x-rate-limit-ip': '2:5:60', 'x-rate-limit-ip-state': '1:5:30' }, 200);
  golden('ratelimit-after-headers', { wait: l.wait('search'), saved: l.save() });
});

test('a 429 waits for retry-after, 60 s when it is not given', () => {
  const now = clock(), l = createLimiter(now);
  l.note('a', {}, 429);
  assert.ok(l.wait('a') >= 60_000);
  l.note('b', { 'retry-after': '5' }, 429);
  assert.ok(l.wait('b') >= 5_000 && l.wait('b') < 60_000);
});

test('what is saved can be loaded by another limiter', () => {
  const now = clock(), a = createLimiter(now);
  a.note('search', {}, 429);
  const b = createLimiter(now); b.load(a.save());
  assert.equal(b.wait('search'), a.wait('search'));
});

test('load ignores rubbish', () => {
  const l = createLimiter(clock());
  l.load(null); l.load('x'); l.load({ search: 5 }); l.load({ search: { rules: [['x']], hist: ['a'] } });
  assert.equal(l.wait('search'), 0);
});
