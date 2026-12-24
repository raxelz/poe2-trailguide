// How the code is put together, in numbers: `npm run metrics` prints them, `npm run metrics -- --save` keeps them in test/metrics-baseline.json.
// They are for watching a refactor: the big objects get smaller, they know fewer of each other, and the page reaches for fewer globals.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

const SOURCES = ['main.js', 'preload.js', 'pricecheck.js', 'alerts.js', 'ratelimit.js', 'updater.js', 'iteminfo.js']
  .concat(jsFiles('main'), jsFiles('renderer'));

// every script in a folder and its sub-folders (renderer/: the page; main/: what is being taken out of main.js)
function jsFiles(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? jsFiles(dir + '/' + e.name) : e.name.endsWith('.js') ? [dir + '/' + e.name] : []));
}

const files = {};
for (const f of SOURCES) { const t = read(f); files[f] = { lines: t.split('\n').length, kb: Math.round(Buffer.byteLength(t) / 1024) }; }

// the top-level objects of the page's scripts (`const Name = {` … up to the next one): size, methods, and which of the others it uses
function objectsOf(fileList) {
  const starts = [];
  for (const file of fileList) {
    const lines = read(file).split('\n');
    const here = [];
    lines.forEach((l, i) => { const m = l.match(/^ {0,2}(?:export )?const ([A-Z][A-Za-z0-9]*) = \{/); if (m) here.push({ name: m[1], at: i, indent: l.search(/\S/) }); });
    here.forEach((o, k) => { o.end = k + 1 < here.length ? here[k + 1].at : lines.length; o.text = lines.slice(o.at, o.end).join('\n'); });
    starts.push(...here);
  }
  const names = starts.map((o) => o.name);
  return starts.map((o) => ({
    name: o.name,
    lines: o.end - o.at,
    methods: (o.text.match(new RegExp('^ {' + (o.indent + 2) + '}(?:async )?[A-Za-z_$][\\w$]*\\(.*\\) \\{', 'gm')) || []).length, // (methods sit two spaces in from the line that opens the object)
    knows: names.filter((n) => n !== o.name && new RegExp('\\b' + n + '\\.').test(o.text)).length,
  })).sort((x, y) => y.lines - x.lines);
}

// the page's own code: app.js and the modules taken out of it (economy.js and pricecheck.js are other windows)
const PAGE = jsFiles('renderer').filter((f) => f === 'renderer/app.js' || f.startsWith('renderer/lib/') || f.startsWith('renderer/features/'));
const app = PAGE.map(read).join('\n');
const count = (re) => (app.match(re) || []).length;
const objects = objectsOf(PAGE);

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
