// The timer's act at start-up, when the log no longer holds the campaign's start to replay.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

test('the area read at start-up gives the act for a manual start, and never replaces what the log replay found', async () => {
  const { createTimer } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'timer', 'timer.js')).href);
  const Timer = createTimer({ api: {}, clock: { now: () => 0 } });
  Timer.seeArea('HideoutFelled');
  assert.equal(Timer.seenAct, undefined);
  Timer.seeArea('G3_1');
  assert.equal(Timer.seenAct, 3);
  Timer.seeArea('G2_1');
  assert.equal(Timer.seenAct, 3);
});
