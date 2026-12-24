// Golden files: what a function gave when the tests were written, kept as JSON in test/snapshots/unit.
// The first run of a new check saves it; later runs have to give the same. A change you meant to make: UPDATE_SNAPSHOTS=1 npm run test:unit
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const DIR = path.join(__dirname, '..', 'snapshots', 'unit');

module.exports = function golden(name, value) {
  const file = path.join(DIR, name + '.json');
  const got = JSON.stringify(value, null, 1) + '\n';
  if (process.env.UPDATE_SNAPSHOTS === '1' || !fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, got);
    return;
  }
  assert.equal(got, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), `${name} is not what it was; if the change is meant: UPDATE_SNAPSHOTS=1 npm run test:unit`);
};
