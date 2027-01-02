'use strict';
// The global hotkeys: which key does what, claiming them with the system, and which ones another program already holds.
// What a hotkey does is handed in as `actions`, so this runs on its own in tests with a fake `globalShortcut`.

// globalShortcut: Electron's. settings(): the saved settings (its `hotkeys` say which key does what; it is asked each time since the object can be replaced).
// actions: { priceCheck(), portfolio(), toggle(), economy(), timer(name), clickThrough(), compact(), step(+1 | -1), hud(), hudEdit(), waystoneCheck() }
function createHotkeys({ globalShortcut, settings, actions }) {
  // claim every hotkey again (after the keys were changed in Settings); returns the keys another program already holds
  function register() {
    globalShortcut.unregisterAll();
    const h = settings().hotkeys, fails = [];
    const reg = (acc, fn) => { try { if (acc && !globalShortcut.register(acc, fn)) fails.push(acc); } catch { fails.push(acc); } };
    reg(h.priceCheck, () => actions.priceCheck());
    reg(h.portfolio, () => actions.portfolio());
    reg(h.toggle, () => actions.toggle());
    reg(h.economy, () => actions.economy());
    reg(h.timerPause, () => actions.timer('pause'));
    reg(h.timerFinish, () => actions.timer('finish'));
    reg(h.timerSplit, () => actions.timer('split'));
    reg(h.timerReset, () => actions.timer('reset'));
    reg(h.clickThrough, () => actions.clickThrough());
    reg(h.compact, () => actions.compact());
    reg(h.next, () => actions.step(+1));
    reg(h.prev, () => actions.step(-1));
    reg(h.hud, () => actions.hud());
    reg(h.hudEdit, () => actions.hudEdit());
    reg(h.waystoneCheck, () => actions.waystoneCheck()); // claimed last: a key of your own that has the same combination keeps it
    return fails;
  }

  // which hotkeys are really active (false = another program has that key)
  function status() {
    return Object.fromEntries(Object.entries(settings().hotkeys).filter(([, a]) => a).map(([k, a]) => { try { return [k, globalShortcut.isRegistered(a)]; } catch { return [k, false]; } }));
  }

  return { register, status, release: () => globalShortcut.unregisterAll() };
}

module.exports = { createHotkeys };
