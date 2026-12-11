// This version's part of CHANGELOG.md, which becomes the notes of its release. `node scripts/notes.js` prints it.
const fs = require('fs'), path = require('path');
const { version } = require('../package.json');

const log = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
const section = log.split(/^## /m).find((s) => s.split('\n')[0].trim() === version);
if (!section) throw new Error(`CHANGELOG.md has no "## ${version}" section`);

module.exports = section.slice(section.indexOf('\n') + 1).trim() + '\n';
if (require.main === module) process.stdout.write(module.exports);
