// What a release needs: the changelog has the section of the version in package.json (the release workflow takes its notes from there)
const test = require('node:test');
const assert = require('node:assert/strict');
const { version } = require('../../package.json');

test('the changelog has a section for the version in package.json', () => {
  const notes = require('../../scripts/notes.js');
  assert.ok(notes.trim().length > 20, `CHANGELOG.md has an empty "## ${version}" section`);
});

test('package.json and package-lock.json say the same version', () => {
  const lock = require('../../package-lock.json');
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
});
