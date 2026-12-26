// main/health.js with a fake disk, process table, dialog and clock: the running.pid file, another copy still alive, a start-up that fails, the no-window watchdog.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHealth } = require('../../main/health.js');

const FILE = path.join('/data', 'running.pid');

function world(over = {}) {
  const files = new Map(), calls = [], alive = new Set(), timers = new Map();
  let nextTimer = 1, now = 0;
  const w = { files, calls, alive, logs: [], sleeps: [], choice: 0 };
  const fs = {
    readFileSync: (f, enc) => { assert.equal(enc, 'utf8'); if (!files.has(f)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); return files.get(f); },
    writeFileSync: (f, text) => { if (over.writeFails) throw new Error('EACCES'); assert.equal(typeof text, 'string'); files.set(f, text); },
    unlinkSync: (f) => { if (!files.has(f)) throw new Error('ENOENT'); files.delete(f); calls.push(['unlink']); },
  };
  w.dialog = {
    showErrorBox: (title, text) => { calls.push(['errorBox', title, text]); if (over.boxFails) throw new Error('no display'); },
    showMessageBoxSync: (opts) => { calls.push(['messageBox', opts]); return w.choice; },
  };
  w.advance = (ms) => { now += ms; for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); } };
  w.pending = () => timers.size;
  w.health = createHealth({ platform: 'win32',
    fs, path, userDir: () => '/data', pid: 100, isAlive: (p) => { calls.push(['isAlive', p]); return alive.has(p); },
    dialog: w.dialog, exit: (code) => calls.push(['exit', code]), log: (t) => w.logs.push(t),
    timers: { setTimeout: (fn, ms) => { const id = nextTimer++; timers.set(id, { at: now + ms, fn }); calls.push(['setTimeout', ms]); return id; }, clearTimeout: (id) => { timers.delete(id); } },
    sleep: async (ms) => { w.sleeps.push(ms); if (over.onSleep) over.onSleep(w, w.sleeps.length); },
    ...over.deps,
  });
  return w;
}
const exits = (w) => w.calls.filter((c) => c[0] === 'exit').map((c) => c[1]);

test('otherCopy: nothing when there is no file, a garbage file, our own id or a dead process', () => {
  const w = world();
  assert.equal(w.health.otherCopy(), null);
  for (const text of ['', 'abc', '0', '-7', '1.5x0', '100', ' 100\n']) { w.files.set(FILE, text); w.alive.add(1); assert.equal(w.health.otherCopy(), null, JSON.stringify(text)); }
  w.files.set(FILE, '4321'); // not alive
  assert.equal(w.health.otherCopy(), null);
});

test('otherCopy: what is not a plain process id is never one, even when every process looks alive', () => {
  const w = world({ deps: { isAlive: () => true } });
  for (const text of ['abc', 'x12', '12abc', '-7', '1.5', '0', '00', '100', '']) { w.files.set(FILE, text); assert.equal(w.health.otherCopy(), null, JSON.stringify(text)); }
  w.files.set(FILE, '12'); assert.equal(w.health.otherCopy(), 12);
  w.files.set(FILE, '007'); assert.equal(w.health.otherCopy(), 7);
});

test('otherCopy: the id of another copy that is alive, read with spaces and a newline around it', () => {
  const w = world();
  w.files.set(FILE, ' 4321\r\n'); w.alive.add(4321);
  assert.equal(w.health.otherCopy(), 4321);
  assert.deepEqual(w.calls.filter((c) => c[0] === 'isAlive'), [['isAlive', 4321]]);
});

test('otherCopy: it is isAlive that decides whether the id in the file is another copy', () => {
  const w = world();
  w.files.set(FILE, '55');
  assert.equal(w.health.otherCopy(), null);
  w.alive.add(55);
  assert.equal(w.health.otherCopy(), 55);
});

test('runningElsewhere: no other copy means no waiting at all', async () => {
  const w = world();
  assert.equal(await w.health.runningElsewhere(), null);
  assert.deepEqual(w.sleeps, []);
});

test('runningElsewhere: waits while the other copy is shutting down, and stops as soon as it is gone', async () => {
  const w = world({ onSleep: (world_, n) => { if (n === 3) world_.alive.delete(9); } });
  w.files.set(FILE, '9'); w.alive.add(9);
  assert.equal(await w.health.runningElsewhere(), null);
  assert.deepEqual(w.sleeps, [250, 250, 250]);
});

test('runningElsewhere: a copy that stays alive is reported after 3 seconds (12 polls of 250 ms)', async () => {
  const w = world();
  w.files.set(FILE, '9'); w.alive.add(9);
  assert.equal(await w.health.runningElsewhere(), 9);
  assert.equal(w.sleeps.length, 12);
  assert.ok(w.sleeps.every((ms) => ms === 250));
});

test('runningElsewhere: the wait and the step can be chosen', async () => {
  const w = world();
  w.files.set(FILE, '9'); w.alive.add(9);
  assert.equal(await w.health.runningElsewhere(1000, 500), 9);
  assert.deepEqual(w.sleeps, [500, 500]);
});

test('claim writes our id as text; a disk that refuses is logged, not thrown', () => {
  const w = world();
  w.health.claim();
  assert.equal(w.files.get(FILE), '100');
  const bad = world({ writeFails: true });
  assert.doesNotThrow(() => bad.health.claim());
  assert.equal(bad.logs.length, 1);
  assert.match(bad.logs[0], /running\.pid.*EACCES/);
});

test('release removes the file only when it is ours, and never throws', () => {
  const w = world();
  w.health.release(); // no file
  w.files.set(FILE, '100\n'); w.health.release();
  assert.equal(w.files.has(FILE), false);
  w.files.set(FILE, '200'); w.health.release();
  assert.equal(w.files.get(FILE), '200', 'another copy’s file is left alone');
});

test('guard: a body that works returns its result and nothing else happens', async () => {
  const w = world();
  assert.equal(w.health.guard(() => 7), 7);
  assert.equal(await w.health.guard(async () => 8), 8);
  assert.deepEqual(w.calls, []);
  assert.deepEqual(w.logs, []);
});

test('guard: a body that throws is logged, shown, released and the app exits with 1', () => {
  const w = world();
  w.files.set(FILE, '100');
  w.health.guard(() => { throw new Error('boom'); });
  assert.equal(w.logs.length, 1);
  assert.match(w.logs[0], /Something went wrong while starting: Error: boom\n\s+at /, 'the log keeps the stack');
  const box = w.calls.find((c) => c[0] === 'errorBox');
  assert.equal(box[1], 'PoE2 Trailguide could not start');
  assert.match(box[2], /Something went wrong while starting\.\n\nboom\n\n.*errors\.log/s);
  assert.equal(w.files.has(FILE), false);
  assert.deepEqual(exits(w), [1]);
});

test('guard: an async body that rejects does the same; so does a rejection that is not an Error', async () => {
  const w = world();
  await w.health.guard(async () => { throw new Error('later'); });
  assert.match(w.logs[0], /^Something went wrong while starting: Error: later\n\s+at /);
  assert.match(w.calls.find((c) => c[0] === 'errorBox')[2], /^Something went wrong while starting\.\n\nlater\n\n/);
  assert.deepEqual(exits(w), [1]);
  const v = world();
  await v.health.guard(() => Promise.reject('plain text'));
  assert.match(v.logs[0], /plain text/);
  assert.match(v.calls.find((c) => c[0] === 'errorBox')[2], /plain text/);
});

test('guard: when even the message box fails the app still exits', () => {
  const w = world({ boxFails: true });
  w.health.guard(() => { throw new Error('x'); });
  assert.deepEqual(exits(w), [1]);
});

test('watchdog: no window at the deadline is a failed start; a window is fine', () => {
  const w = world();
  w.health.watchdog(() => false);
  assert.deepEqual(w.calls.filter((c) => c[0] === 'setTimeout'), [['setTimeout', 20000]]);
  w.advance(19999); assert.deepEqual(exits(w), []);
  w.advance(1); assert.deepEqual(exits(w), [1]);
  assert.match(w.logs[0], /The window did not open.*no window 20 seconds after start/s);
  const ok = world();
  ok.health.watchdog(() => true);
  ok.advance(60000);
  assert.deepEqual(exits(ok), []);
  assert.deepEqual(ok.logs, []);
});

test('watchdog: the returned function cancels it, and the wait can be chosen', () => {
  const w = world();
  const cancel = w.health.watchdog(() => false, 5000);
  assert.equal(w.pending(), 1);
  cancel();
  assert.equal(w.pending(), 0);
  w.advance(10000);
  assert.deepEqual(exits(w), []);
  w.health.watchdog(() => false, 5000);
  w.advance(5000);
  assert.deepEqual(exits(w), [1]);
  assert.match(w.logs[0], /no window 5 seconds/);
});

test('askAboutOther: Quit returns false, Start anyway returns true, and the box names the process and the way out', () => {
  const w = world();
  w.choice = 0; assert.equal(w.health.askAboutOther(4321), false);
  w.choice = 1; assert.equal(w.health.askAboutOther(4321), true);
  const opts = w.calls.find((c) => c[0] === 'messageBox')[1];
  assert.deepEqual(opts.buttons, ['Quit', 'Start anyway']);
  assert.equal(opts.defaultId, 0);
  assert.equal(opts.cancelId, 0);
  assert.equal(opts.type, 'warning');
  assert.match(opts.message, /process 4321/);
  assert.match(opts.detail, /Task Manager/);
  w.choice = -1; assert.equal(w.health.askAboutOther(1), false, 'closing the box is Quit');
});
