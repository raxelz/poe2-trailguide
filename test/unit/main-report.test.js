// main/report.js: the pre-filled issue.
const test = require('node:test');
const assert = require('node:assert/strict');
const { reportUrl } = require('../../main/report.js');

test('the issue address carries the version and the system, safely encoded', () => {
  const url = new URL(reportUrl({ repo: 'a/b', version: '1.2.3', platform: 'linux', release: '6.8 & more', arch: 'x64' }));
  assert.equal(url.origin + url.pathname, 'https://github.com/a/b/issues/new');
  assert.equal(url.searchParams.get('labels'), 'bug');
  assert.match(url.searchParams.get('body'), /App version: 1\.2\.3\nSystem: Linux 6\.8 & more \(x64\)/);
});
