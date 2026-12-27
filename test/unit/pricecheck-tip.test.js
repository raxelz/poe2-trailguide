// The card of a hovered listing is a window beside the price check window: on the right if the screen has room, else on the left.
const test = require('node:test');
const assert = require('node:assert/strict');

// pricecheck.js needs electron at load; only its placing function is looked at here
const Module = require('module');
const load = Module._load;
Module._load = function (request, ...rest) { return request === 'electron' ? {} : load.call(this, request, ...rest); };
const { tipBounds } = require('../../pricecheck.js');
Module._load = load;

const WA = { x: 0, y: 0, width: 1920, height: 1080 };

test('the card goes to the right of the window when there is room, level with the row', () => {
  const r = tipBounds({ x: 100, y: 200, width: 440, height: 640 }, WA, 150, 300);
  assert.deepEqual(r, { x: 546, y: 344, width: 440, height: 300 });
});

test('with no room on the right it goes to the left', () => {
  const r = tipBounds({ x: 1400, y: 200, width: 440, height: 640 }, WA, 150, 300);
  assert.equal(r.x, 1400 - 6 - 440);
});

test('with room on neither side it is squeezed in at the right edge of the screen', () => {
  const r = tipBounds({ x: 200, y: 0, width: 1500, height: 600 }, { ...WA, width: 1920 }, 0, 100);
  assert.equal(r.x, 1920 - 440);
});

test('it stays inside the screen vertically, and is never taller than it', () => {
  assert.equal(tipBounds({ x: 100, y: 900, width: 440, height: 640 }, WA, 400, 500).y, 1080 - 500 - 8);
  assert.equal(tipBounds({ x: 100, y: 0, width: 440, height: 640 }, WA, 0, 500).y, 8);
  assert.equal(tipBounds({ x: 100, y: 0, width: 440, height: 640 }, WA, 0, 5000).height, 1080 - 16);
});
