// Run from source (`npm start`): pick up edits while the app is running. Never in the packaged app.
// A changed page or data file reloads the windows; a changed main-process file restarts the app.
// A file that doesn't parse (saved half-way) is left alone until its next save.
//   createDevWatch({ fs, path, root, isPackaged, relaunch, reload, timers, error }) → { start }
//   parsesAsCode(text)  throws when the text is not valid code (module syntax is allowed)

// Does this file's text parse? The page's files are ES modules (import / export), which vm.Script cannot read, so
// the import and export lines are taken out first: what is left is checked as a plain script. That is enough to tell "saved half-way" from "fine".
function parsesAsCode(text) {
  const plain = text
    .replace(/^import\s[^;]*?from\s*['"][^'"]+['"];?/gm, '')
    .replace(/^import\s*['"][^'"]+['"];?/gm, '')
    .replace(/^export\s*(\{[^}]*\}|\*[^;]*?)\s*(from\s*['"][^'"]+['"])?;?/gm, '')
    .replace(/^export\s+(default\s+)?/gm, '');
  new (require('vm').Script)(plain);
}

function createDevWatch({ fs, path, root, isPackaged, relaunch, reload, timers = { setTimeout, clearTimeout }, error = console.error }) {
  function start() {
    if (isPackaged) return;
    const seen = new Map(); // file -> last change. Windows also reports files that were merely read.
    const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
    const parses = (f) => {
      try {
        const text = fs.readFileSync(f, 'utf8');
        if (f.endsWith('.json')) JSON.parse(text); else if (f.endsWith('.js')) parsesAsCode(text);
        return true;
      } catch (e) { error(`Not reloading, ${path.basename(f)}: ${e.message}`); return false; }
    };
    let timer = null, restart = false;
    const apply = () => { if (restart) relaunch(); else reload(); };
    const watch = (dir, wanted, needsRestart, recursive = false) => {
      for (const name of fs.readdirSync(dir, { recursive })) if (wanted.test(name)) seen.set(path.join(dir, name), mtime(path.join(dir, name)));
      fs.watch(dir, { recursive }, (_e, name) => {
        if (!name || !wanted.test(name)) return;
        const f = path.join(dir, name), t = mtime(f);
        if (!t || t === seen.get(f) || !parses(f)) return;
        seen.set(f, t); restart = restart || needsRestart;
        timers.clearTimeout(timer); timer = timers.setTimeout(apply, 500); // several files saved together = one reload
      });
    };
    watch(root, /^(main|preload|pricecheck|ratelimit|alerts|updater)\.js$/, true);
    watch(path.join(root, 'main'), /\.js$/, true);
    watch(path.join(root, 'renderer'), /\.(js|css|html)$/, false, true);
    watch(path.join(root, 'data'), /\.json$/, false);
  }
  return { start };
}

module.exports = { createDevWatch, parsesAsCode };
