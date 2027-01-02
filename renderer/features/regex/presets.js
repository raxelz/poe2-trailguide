// The Regex tool's own presets: a selection you name and pick again later, kept apart for each of its pages. The tool remembers what is
// picked by position, which a data update can move, so a preset keeps the names ("Group|Label", or "kind|mod" for a relic mod).
// The methods at the end are mixed onto the Regex object, like the Campaign tab's: `this` is the Regex tool.
import { $, $$, esc, toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { OUT } from './picks.js';

const MAX_NAME = 40;
const joins = (mode) => mode !== 'vendor'; // the pages with an "Any of / All of" switch

// every button of a mode, as [its key in the selection, its name]; `vendor` is the groups of the page (unused for relics)
export function buttons(mode, vendor, relics) {
  if (mode === 'relic') return relics.map((m, i) => [String(i), `${m.kind}|${m.mod}`]);
  return vendor.groups.flatMap((g, gi) => g.options.map((o, oi) => [`${gi}:${oi}`, `${g.name}|${o.label}`]));
}

// what is picked now, in the words a preset is saved in
export function take(mode, table, sel) {
  const named = (is) => table.filter(([key]) => is(sel[key])).map(([, name]) => name).sort();
  const picks = named((state) => state && state !== OUT), out = named((state) => state === OUT);
  const join = joins(mode) ? { join: sel._join === 'all' ? 'all' : 'any' } : {};
  const typed = mode === 'relic' ? {} : { custom: (sel.custom || '').trim(), excl: (sel.excl || '').trim() };
  return { picks, ...(out.length ? { out } : {}), ...typed, ...join }; // `out`: what is ruled out
}

// make the selection what the preset says (a button that no longer exists is left out)
export function put(mode, table, sel, preset) {
  for (const key of Object.keys(sel)) if (/^\d+(:\d+)?$/.test(key)) delete sel[key];
  for (const [key, name] of table) {
    if (preset.picks.includes(name)) sel[key] = true;
    else if (preset.out?.includes(name)) sel[key] = OUT;
  }
  if (joins(mode)) sel._join = preset.join === 'all' ? 'all' : 'any';
  if (mode !== 'relic') Object.assign(sel, { custom: preset.custom || '', excl: preset.excl || '' });
}

// does the selection hold exactly what this preset would put there?
export function holds(mode, table, sel, preset) {
  const would = {};
  put(mode, table, would, preset);
  return JSON.stringify(take(mode, table, would)) === JSON.stringify(take(mode, table, sel));
}

const nothing = (s) => !s.picks.length && !s.out && !s.custom && !s.excl;

export function createSavedPresets() {
  return {
    saved: store.get('rxPresets', []), // [{ name, mode: 'vendor' | 'relic' | 'waystone' | 'tablet', picks, out, custom, excl, join }]
    naming: null, // the name box, while it is open: { was: the preset being renamed or '', text }
    table() { return buttons(this.mode, this.maps?.[this.mode] || this.vendor, this.relics); },
    mine() { return this.saved.filter((p) => p.mode === this.mode); },
    // the saved preset that is exactly what is picked now, if any
    activeSaved() { const table = this.table(), sel = this.sel[this.mode]; return this.mine().find((p) => holds(this.mode, table, sel, p)) || null; },
    keepSaved(list) { this.saved = list; store.set('rxPresets', list); this.naming = null; this.drawSaved(); },
    // press a preset to take it; press it again to clear
    useSaved(name) {
      const preset = this.mine().find((p) => p.name === name), sel = this.sel[this.mode];
      if (!preset) return;
      put(this.mode, this.table(), sel, this.activeSaved() === preset ? { picks: [] } : preset);
      this.renderLists(); this.update();
    },
    // the name box was confirmed: save what is picked under that name, or rename the preset
    nameSaved() {
      const name = this.naming.text.trim().slice(0, MAX_NAME), was = this.naming.was;
      if (!name) return toast('Give the preset a name');
      const clash = this.mine().find((p) => p.name === name);
      if (was) {
        if (clash && name !== was) return toast('You already have a preset with that name');
        return this.keepSaved(this.saved.map((p) => (p.mode === this.mode && p.name === was ? { ...p, name } : p)));
      }
      if (clash && !confirm(`Replace your preset “${name}” with what is picked now?`)) return;
      const made = { name, mode: this.mode, ...take(this.mode, this.table(), this.sel[this.mode]) };
      this.keepSaved(clash ? this.saved.map((p) => (p === clash ? made : p)) : [...this.saved, made]);
      toast('Saved “' + name + '”');
    },
    deleteSaved(preset) {
      if (confirm(`Delete your preset “${preset.name}”?`)) this.keepSaved(this.saved.filter((p) => p !== preset));
    },
    savedHtml(active) {
      const chips = this.mine().map((p) => `<span class="chip preset ${p === active ? 'on' : ''}" data-mine="${esc(p.name)}">${esc(p.name)}</span>`).join('');
      const box = this.naming && `<div class="rxname"><input id="rxName" maxlength="${MAX_NAME}" placeholder="Name, e.g. Caster boots" value="${esc(this.naming.text)}"><button id="rxNameOk" class="primary">${this.naming.was ? 'Rename' : 'Save'}</button><button id="rxNameNo">Cancel</button></div>`;
      const row = box || `<div class="rxname"><button id="rxSaveAs">＋ Save what is picked</button>${active ? '<button id="rxRename">Rename</button><button id="rxDelete">Delete</button>' : ''}</div>`;
      return `<div class="grp"><h4>My presets${chips ? ' <span class="muted">(click again to clear)</span>' : ''}</h4>${chips ? `<div class="chips">${chips}</div>` : ''}${row}</div>`;
    },
    drawSaved() {
      const active = this.activeSaved();
      $('#rxMine').innerHTML = this.savedHtml(active);
      $$('#rxMine [data-mine]').forEach((c) => (c.onclick = () => this.useSaved(c.dataset.mine)));
      if (this.naming) return this.wireName();
      $('#rxSaveAs').onclick = () => {
        if (nothing(take(this.mode, this.table(), this.sel[this.mode]))) return toast('Pick some options first');
        this.openName('');
      };
      if (!active) return;
      $('#rxRename').onclick = () => this.openName(active.name);
      $('#rxDelete').onclick = () => this.deleteSaved(active);
    },
    openName(was) { this.naming = { was, text: was }; this.drawSaved(); $('#rxName').focus(); },
    closeName() { this.naming = null; this.drawSaved(); },
    wireName() {
      const input = $('#rxName');
      input.oninput = () => (this.naming.text = input.value);
      input.onkeydown = (e) => { if (e.key === 'Enter') this.nameSaved(); else if (e.key === 'Escape') this.closeName(); };
      $('#rxNameOk').onclick = () => this.nameSaved();
      $('#rxNameNo').onclick = () => this.closeName();
    },
  };
}
