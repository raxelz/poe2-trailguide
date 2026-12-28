// Starting up safely: a copy that failed to start must not stay behind as an invisible process, and a second copy must not
// start on top of a stuck one (the two would fight over the saved progress, and the new one comes up blank and saves nothing).
//   claim()         remember that this copy is running (a small running.pid file in the user data folder)
//   release()       forget it again when this copy quits (only if the file is still ours)
//   otherCopy()     the process id of another copy that is still alive, or null
//   runningElsewhere()  the same, after giving a copy that is just restarting itself a few seconds to go
//   guard(body)     run the start-up; if it throws, say so and quit instead of staying windowless
//   watchdog(...)   if no window exists a while after start, say so and quit
//   askAboutOther() the message when another copy is alive: quit, or start anyway. Returns true to go on.
function createHealth({ fs, path, userDir, pid, isAlive, dialog, exit, log, timers = { setTimeout, clearTimeout }, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), name = 'PoE2 Trailguide', platform = process.platform }) {
  const file = () => path.join(userDir(), 'running.pid');

  function otherCopy() {
    let text;
    try { text = fs.readFileSync(file(), 'utf8'); } catch { return null; }
    const digits = String(text).trim();
    if (!/^\d+$/.test(digits)) return null;
    const other = Number(digits);
    if (other <= 0 || other === pid) return null;
    return isAlive(other) ? other : null;
  }

  // A copy that is just restarting itself (the dev watcher, the updater) is still alive for a moment: give it time to go.
  async function runningElsewhere(waitMs = 3000, stepMs = 250) {
    let other = otherCopy();
    for (let waited = 0; other && waited < waitMs; waited += stepMs) { await sleep(stepMs); other = otherCopy(); }
    return other;
  }

  function claim() { try { fs.writeFileSync(file(), String(pid)); } catch (e) { log('could not write running.pid: ' + (e && e.message || e)); } }

  function release() {
    try { if (String(fs.readFileSync(file(), 'utf8')).trim() === String(pid)) fs.unlinkSync(file()); } catch { /* nothing to forget */ }
  }

  function fail(reason, error) {
    log(`${reason}: ${error && error.stack || error}`);
    try { dialog.showErrorBox(`${name} could not start`, `${reason}.\n\n${error && error.message || error}\n\nThe details are in errors.log in the app's data folder. Please start the app again; if this keeps happening, report it with that file.`); } catch { /* the message is a courtesy */ }
    release();
    exit(1);
  }

  function guard(body) {
    try {
      const result = body();
      if (result && typeof result.catch === 'function') return result.catch((e) => fail('Something went wrong while starting', e));
      return result;
    } catch (e) { return fail('Something went wrong while starting', e); }
  }

  function watchdog(hasWindow, ms = 20000) {
    const timer = timers.setTimeout(() => { if (!hasWindow()) fail('The window did not open', new Error('no window ' + ms / 1000 + ' seconds after start')); }, ms);
    return () => timers.clearTimeout(timer);
  }

  function askAboutOther(other) {
    const choice = dialog.showMessageBoxSync({
      type: 'warning', title: name, buttons: ['Quit', 'Start anyway'], defaultId: 0, cancelId: 0, noLink: true,
      message: `${name} seems to be running already (process ${other}), maybe stuck without a window.`,
      detail: `Close it first (${platform === 'win32' ? `Task Manager, Details tab, "${name}" or electron.exe, End process tree` : `end "${name}" or "electron" in your system monitor`}) and start the app again.\n\nStarting a second copy next to it can leave your saved progress unreadable: it would show an empty profile and save nothing until the first copy is gone.`,
    });
    return choice === 1;
  }

  return { claim, release, otherCopy, runningElsewhere, guard, watchdog, askAboutOther };
}

module.exports = { createHealth };
