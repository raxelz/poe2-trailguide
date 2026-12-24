// Sets the version for a release: `npm run bump -- 0.17.0` changes package.json and package-lock.json, and checks that CHANGELOG.md has
// a "## 0.17.0" section to be the release notes. Commit it with the pull request; merging that to main releases it (see .github/workflows/release.yml).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version || '')) { console.error('Usage: npm run bump -- 1.2.3'); process.exit(1); }

const log = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
if (!new RegExp(`^## ${version.replace(/\./g, '\.')}\s*$`, 'm').test(log)) { console.error(`CHANGELOG.md has no "## ${version}" section: write the notes first.`); process.exit(1); }

// edit the text, not the parsed JSON, so the line endings and layout stay as they are
const edit = (file, fn) => { const f = path.join(root, file), s = fs.readFileSync(f, 'utf8'), out = fn(s); if (out === s) console.log(file + ' already at ' + version); else { fs.writeFileSync(f, out); console.log(file + ' → ' + version); } };
edit('package.json', (s) => s.replace(/("version":\s*")[^"]+(")/, `$1${version}$2`));
edit('package-lock.json', (s) => s.replace(/("version":\s*")[^"]+(")/, `$1${version}$2`).replace(/("packages":\s*\{\s*"":\s*\{[^}]*?"version":\s*")[^"]+(")/, `$1${version}$2`));
