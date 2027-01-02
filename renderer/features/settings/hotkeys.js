// The hotkey editor of the settings: click a box and press a combination.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$, esc, toast } from '../../lib/dom.js';
import { S } from '../../lib/state.js';

export function createHotkeys({ api, peers }) {
// hotkey editor: click a box and press a combination; it's turned into an Electron accelerator
const Hotkeys = {
  LABELS: [['priceCheck', 'Price check (hover an item)'], ['portfolio', 'Add the hovered item to your portfolio'], ['waystoneCheck', 'Waystone check on its own key (optional)'], ['timerPause', 'Timer: start / pause / resume'], ['timerFinish', 'Timer: stop (finish run)'], ['timerSplit', 'Timer: split (next act)'], ['timerReset', 'Timer: reset'], ['toggle', 'Show / hide overlay'], ['clickThrough', 'Click-through on/off'], ['compact', 'Compact mode on/off'], ['prev', 'Campaign: previous stop'], ['next', 'Campaign: next stop'], ['economy', 'Economy tracker'], ['hud', 'On-screen widgets on/off'], ['hudEdit', 'Arrange the on-screen widgets']],
  KEYMAP: { ' ': 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', '+': 'Plus', Escape: 'Esc' },
  init() {
    this.draw(S.hotkeys);
    $('#hkDefaults').onclick = () => { this.draw(S.defaultHotkeys || {}); this.save(); };
    this.status();
  },
  async save() {
    const hk = {}; $$('#hkList input').forEach((i) => (hk[i.dataset.k] = i.value));
    const dup = Object.values(hk).filter((v, i, a) => v && a.indexOf(v) !== i);
    if (dup.length) { toast('Used twice: ' + dup.join(', ')); return; }
    S.hotkeys = { ...S.hotkeys, ...hk };
    const r = await api.setSettings({ hotkeys: S.hotkeys });
    toast(r?.fails?.length ? '⚠ Taken by another program: ' + r.fails.join(', ') : '✓ Hotkey saved', 3000);
    this.status(); peers.Timer.render(); peers.Prices.pk && peers.Prices.pk();
  },
  async status() {
    const st = await api.hotkeyStatus();
    $$('#hkList .hs').forEach((el) => { const k = el.dataset.k, v = $(`#hkList input[data-k="${k}"]`).value; el.textContent = !v ? '' : st[k] ? '✓' : '✗'; el.className = 'hs ' + (!v ? '' : st[k] ? 'ok' : 'bad'); el.title = !v ? '' : st[k] ? 'Active' : 'Not active: another program uses this key'; });
  },
  draw(h) {
    // the other way to price check starts with the game's own copy key: listed under it, but not one you can change
    const copy = '<span>Copy an item, then “Check copied item” in Market</span><span class="fixed" title="This is the game’s own copy key, so it can’t be changed">Control+C</span><b></b>';
    $('#hkList').innerHTML = this.LABELS.map(([k, label]) => `<span>${esc(label)}</span><input readonly data-k="${k}" value="${esc(h[k] || '')}" placeholder="— none —"><b class="hs" data-k="${k}"></b>${k === 'priceCheck' ? copy : ''}`).join('');
    $$('#hkList input').forEach((inp) => (inp.onkeydown = (e) => {
      e.preventDefault();
      if (e.key === 'Backspace' || e.key === 'Delete') { inp.value = ''; inp.blur(); this.save(); return; }
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; // wait for the real key
      const key = this.KEYMAP[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
      const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
      if (!mods.length && !/^F\d+$/.test(key)) { toast('Use Ctrl, Alt or Shift with that key (F-keys work alone), so typing in the game still works'); return; }
      inp.value = [...mods, key].join('+'); inp.blur(); this.save();
    }));
  }
};
return Hotkeys;
}
