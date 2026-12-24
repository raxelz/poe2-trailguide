// How the code is put together, in numbers: `npm run metrics` prints them, `npm run metrics -- --save` keeps them in test/metrics-baseline.json.
// They are for watching a refactor: the big objects get smaller, they know fewer of each other, and the page reaches for fewer globals.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

const SOURCES = ['main.js', 'preload.js', 'pricecheck.js', 'alerts.js', 'ratelimit.js', 'updater.js', 'iteminfo.js']
  .concat(fs.readdirSync(path.join(ROOT, 'renderer')).filter((f) => f.endsWith('.js')).map((f) => 'renderer/' + f));

const files = {};
for (const f of SOURCES) { const t = read(f); files[f] = { lines: t.split('\n').length, kb: Math.round(Buffer.byteLength(t) / 1024) }; }

// the top-level objects of a script (`const Name = {` … up to the next one): size, methods, and which of the others it uses
function objectsOf(file) {
  const lines = read(file).split('\n');
  const starts = [];
  lines.forEach((l, i) => { const m = l.match(/^const ([A-Z][A-Za-z0-9]*) = \{/); if (m) starts.push({ name: m[1], at: i }); });
  starts.forEach((s, k) => { s.end = k + 1 < starts.length ? starts[k + 1].at : lines.length; s.text = lines.slice(s.at, s.end).join('\n'); });
  const names = starts.map((s) => s.name);
  return starts.map((s) => ({
    name: s.name,
    lines: s.end - s.at,
    methods: (s.text.match(/^ {2}(?:async )?[A-Za-z_$][\w$]*\(.*\) \{/gm) || []).length,
    knows: names.filter((n) => n !== s.name && new RegExp('\\b' + n + '\\.').test(s.text)).length,
  })).sort((a, b) => b.lines - a.lines);
}

const app = read('renderer/app.js');
const count = (re) => (app.match(re) || []).length;
const objects = objectsOf('renderer/app.js');

const out = {
  files,
  renderer: {
    objects: objects.length,
    biggest: objects.slice(0, 10),
    mostEntangled: objects.slice().sort((a, b) => b.knows - a.knows).slice(0, 5).map((o) => ({ name: o.name, knows: o.knows })),
    // what the objects reach for instead of being given it
    windowApi: count(/window\.api\./g),
    storeCalls: count(/\bstore\.(get|set)\(/g),
    dateNow: count(/Date\.now\(\)/g),
    domQueries: count(/(?<![\w$])\$\$?\(|document\.(?:querySelector|getElementById)/g),
  },
  main: { ipcHandlers: (read('main.js').match(/ipcMain\.(?:handle|on)\(/g) || []).length, lines: files['main.js'].lines },
};

const json = JSON.stringify(out, null, 2) + '\n';
if (process.argv.includes('--save')) { fs.writeFileSync(path.join(ROOT, 'test', 'metrics-baseline.json'), json); console.log('saved test/metrics-baseline.json'); } else process.stdout.write(json);
