// The UI tests. `npm run test:ui` runs them (Electron opens the real renderer/index.html in a hidden window, with a fake window.api).
//
// Each file in test/ui/scenarios exports { name, run(t) }. A scenario drives the page (click, emit what the game log would say…) and calls
// t.snapshot('label', '#selector') at the moments that matter. What it finds is saved as readable HTML in test/snapshots/ui/<name>/<label>.html
// and every later run has to draw the same thing. A change you meant to make: `npm run test:ui -- --update`, then look at the diff in git.
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SNAP = path.join(ROOT, 'test', 'snapshots', 'ui');
const UPDATE = process.argv.includes('--update') || process.env.UPDATE_SNAPSHOTS === '1';
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

app.disableHardwareAcceleration();
app.on('window-all-closed', () => {}); // a scenario closes its window; the next one opens another
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-test-')));

// one tag or one piece of text to a line, so a difference shows up as a difference of a few lines
const pretty = (html) => html.replace(/(<\/?[a-zA-Z][^>]*>)/g, '\n$1\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\n') + '\n';

function firstDifference(want, got) {
  const a = want.split('\n'), b = got.split('\n');
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const show = (lines, tag) => lines.slice(Math.max(0, i - 2), i + 6).map((l, k) => `    ${tag} ${Math.max(0, i - 2) + k + 1}: ${l.slice(0, 160)}`).join('\n');
  return `  first difference at line ${i + 1} (${a.length} lines saved, ${b.length} now)\n${show(a, '-')}\n${show(b, '+')}`;
}

async function runScenario(sc, report) {
  const win = new BrowserWindow({
    show: false, width: 470, height: 1000, useContentSize: true,
    webPreferences: {
      preload: path.join(__dirname, 'stub-preload.js'), additionalArguments: [...(sc.realData ? ['--tg-data=real'] : []), ...(sc.tour ? ['--tg-tour'] : [])], contextIsolation: false, nodeIntegration: false, sandbox: false,
      session: session.fromPartition('test-' + sc.name + '-' + Date.now()),
    },
  });
  const wc = win.webContents;
  const problems = [];
  wc.on('console-message', (e) => {
    const m = e.message || '';
    if (e.level === 'error' && !/net::|Failed to load resource|GPU|Autofill/i.test(m)) problems.push('page error: ' + m);
  });
  wc.on('render-process-gone', () => problems.push('the page crashed'));
  /* a scenario can test another page of the app: the on-screen layer is hud.html */ try { await win.loadFile(path.join(ROOT, 'renderer', sc.page || 'index.html')); } catch (e) { report.fail.push(sc.name + ': the page did not load (' + e.message + ')'); win.destroy(); return; }
  await wait(800);

  // pictures that fail to load (there is no network in the tests) turn into lettered badges at some moment: wait for all of them to be done
  // (a picture with loading="lazy" that is not in view is never fetched in a hidden window, so it would stay a picture on a fast machine and
  // be something else on a slow one: load them all now, and give the attribute back as the page had it, so the snapshot does not show it)
  const settle = async () => {
    await wc.executeJavaScript(`Promise.all([...document.images].map((i) => { const was = i.getAttribute('loading'); if (was === 'lazy') i.loading = 'eager'; const done = i.complete ? 0 : new Promise((ok) => { i.addEventListener('load', ok); i.addEventListener('error', ok); setTimeout(ok, 3000); }); return Promise.resolve(done).then(() => { if (was === 'lazy' && i.isConnected) i.setAttribute('loading', 'lazy'); }); }))`);
    await wait(200);
  };
  const inPage = (code) => wc.executeJavaScript(`with (window.__peers) { ${code}
}`);
  const t = {
    wait,
    // the page again as on a first start: nothing saved, nothing played
    async fresh() { await wc.executeJavaScript('localStorage.clear()'); wc.reload(); await new Promise((ok) => wc.once('did-finish-load', ok)); await wait(800); },
    check: (ok, msg) => { if (!ok) report.fail.push(`${sc.name}: ${msg}`); },
    // code that runs in the page, where the objects of the page (Campaign, Money, Atlas, Xp, Prices, esc, initials, pretty…) are known by name: the page offers them as window.__peers
    eval: (code) => inPage(code),
    // code that runs in the page as it is, for a page that has no window.__peers (the on-screen layer)
    page: (code) => wc.executeJavaScript(code),
    click: (sel) => wc.executeJavaScript(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no element ' + ${JSON.stringify(sel)}); e.click(); return true; })()`),
    emit: (ch, d) => wc.executeJavaScript(`window.__emit(${JSON.stringify(ch)}, ${JSON.stringify(d ?? null)})`),
    answer: (name, v) => wc.executeJavaScript(`window.__answer(${JSON.stringify(name)}, ${JSON.stringify(v)})`),
    // a value from the page, kept as JSON (the numbers and choices a function gives, which show a change of logic more plainly than the page)
    async state(label, expr) {
      const val = await inPage('JSON.stringify((' + expr + '))');
      const got = JSON.stringify(JSON.parse(val), null, 1) + '\n';
      const file = path.join(SNAP, sc.name, label + '.json');
      if (UPDATE || !fs.existsSync(file)) {
        if (!UPDATE) report.created.push(sc.name + '/' + label);
        fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, got); report.saved++; return;
      }
      const want = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
      if (want === got) { report.same++; return; }
      const out = path.join(ROOT, 'test', '.out', sc.name); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, label + '.json'), got);
      report.fail.push(sc.name + '/' + label + '\n' + firstDifference(want, got) + '\n  (now: test/.out/' + sc.name + '/' + label + '.json)');
    },
    async snapshot(label, sel, opts = {}) {
      await settle();
      const html = await wc.executeJavaScript(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const c = e.cloneNode(true); c.querySelectorAll('script').forEach((s) => s.remove()); c.querySelectorAll('.mv').forEach((m) => { m.dataset.s = '0'; }); /* the movers box flips by a timer */ c.querySelectorAll('.bump').forEach((x) => x.classList.remove('bump')); /* and a number bumps for a moment when it changes */ for (const k of ${JSON.stringify(opts.keep || [])}) c.querySelectorAll(k.sel).forEach((x, i) => { if (i >= k.n) x.remove(); }); return c.outerHTML; })()`);
      const file = path.join(SNAP, sc.name, label + '.html');
      if (html == null) { report.fail.push(`${sc.name}/${label}: nothing matches ${sel}`); return; }
      const got = pretty(html);
      if (UPDATE || !fs.existsSync(file)) {
        if (!UPDATE) report.created.push(`${sc.name}/${label}`);
        fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, got);
        report.saved++;
        return;
      }
      const want = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
      if (want === got) { report.same++; return; }
      const out = path.join(ROOT, 'test', '.out', sc.name); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, label + '.html'), got);
      report.fail.push(`${sc.name}/${label}\n${firstDifference(want, got)}\n  (now drawn: test/.out/${sc.name}/${label}.html)`);
    },
  };
  // a scenario that waits for something that never comes must fail, not hang
  const limit = new Promise((_, no) => setTimeout(() => no(new Error('took more than 60 seconds')), 60000));
  try { await Promise.race([sc.run(t), limit]); } catch (e) { report.fail.push(`${sc.name}: ${e.message}`); }
  for (const p of problems) report.fail.push(`${sc.name}: ${p}`);
  win.destroy();
}

app.whenReady().then(async () => {
  const dir = path.join(__dirname, 'scenarios');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f.includes(ONLY)).sort();
  const report = { same: 0, saved: 0, created: [], fail: [] };
  fs.rmSync(path.join(ROOT, 'test', '.out'), { recursive: true, force: true });
  for (const f of files) await runScenario(require(path.join(dir, f)), report);
  console.log(`${files.length} scenarios: ${report.same} snapshots the same` + (report.saved ? `, ${report.saved} saved` : '') + (report.fail.length ? `, ${report.fail.length} FAILED` : ''));
  if (report.created.length) console.log('new (not compared this time): ' + report.created.join(', '));
  report.fail.forEach((m) => console.log('\nFAIL ' + m));
  app.exit(report.fail.length ? 1 : 0);
});
