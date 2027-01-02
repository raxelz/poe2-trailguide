// The Regex tool: search strings for the in-game stash and vendor filters (vendors, relics, and in maps.js waystones and tablets), and
// the copy button in the title bar.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$, esc, toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { createSavedPresets } from './presets.js';
import { MAP_PAGES, createMapPages, search } from './maps.js';
import { OUT, chipClass, signs, wireChip } from './picks.js';
import { tradeQuery, fitSearch } from './trade.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createRegex({ api, peers }) {
// the copy button: two overlapping sheets (the usual "copy" sign) with an R on the front one
const RX_ICON = '<svg width="19" height="16.8" viewBox="0 0 17 15" aria-hidden="true"><rect x="1" y="1" width="9" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".75"/><rect x="5.5" y="3.5" width="10.5" height="10.5" rx="1.6" fill="#2a2012" stroke="currentColor" stroke-width="1.4"/><text x="10.75" y="12" text-anchor="middle" font-size="8.5" font-weight="800" font-family="Consolas, monospace" fill="currentColor">R</text></svg>';
const Regex = {
  mode: 'vendor', vendor: null, relics: [], sel: store.get('rxSel', { vendor: {}, relic: {} }),
  async init() {
    this.vendor = (await api.data('vendor')) || { groups: [], presets: {} };
    this.relics = (await api.data('relics')) || [];
    this.maps = (await api.data('waystones')) || this.maps;
    for (const mode of Object.keys(MAP_PAGES)) this.sel[mode] ||= {};
    Object.keys(this.sel.vendor).forEach((k) => { if (k.startsWith('preset:')) delete this.sel.vendor[k]; }); // old format
    $$('#rxMode button').forEach((b) => (b.onclick = () => {
      this.mode = b.dataset.m; this.naming = null; $$('#rxMode button').forEach((x) => x.classList.toggle('on', x === b));
      for (const [mode, id] of Object.entries({ vendor: '#rxVendor', relic: '#rxRelic', ...MAP_PAGES })) $(id).classList.toggle('hidden', this.mode !== mode);
      this.renderOpenMap(); this.update();
    }));
    const copy = async () => { const s = this.build(); if (!s) return; await api.copy(s); toast('Copied — paste into the in-game search (Ctrl+F)'); };
    $('#rxCopy').onclick = copy;
    $('#rxTrade').onclick = () => this.searchTrade();
    $('#btnRx').innerHTML = RX_ICON;
    $('#rxTip').onclick = (e) => { // "Custom regex": the Regex tab, in the full window
      if (!e.target.closest('.rxgo')) return;
      peers.openInFull(() => $('#tabs [data-tab="regex"]').click());
    };
    $('#btnRx').onclick = async () => { // the same thing, one click away in compact mode; the icon says it worked
      const b = $('#btnRx'); await copy(); b.textContent = '✔'; clearTimeout(this.rxTick); this.rxTick = setTimeout(() => (b.innerHTML = RX_ICON), 1200);
    };
    $('#rxClear').onclick = () => { this.sel[this.mode] = {}; this.renderLists(); this.update(); };
    this.renderLists(); this.update();
  },
  renderLists() {
    const V = this.vendor, sv = this.sel.vendor;
    const active = this.activePreset();
    let h = `<div class="grp"><h4>Act presets <span class="muted">(click again to clear)</span></h4><div class="chips">${Object.keys(V.presets || {}).map((k) => `<span class="chip preset ${active === k ? 'on' : ''}" data-p="${esc(k)}" title="${esc(this.presetKeys(k).length)} buttons">${esc(k)}</span>`).join('')}</div></div>`;
    const inPreset = new Set(active ? this.presetKeys(active) : []);
    h = '<div class="muted small"><b>+</b> looks for it, <b>−</b> rules it out. Clicking the name goes through both; a right click rules out.</div>' + h;
    // saved picks are kept by position, so a new group goes at the end of the file and says with "after" where it is shown
    const shown = V.groups.map((g, gi) => [g, gi]).filter(([g]) => !g.after);
    V.groups.forEach((g, gi) => { if (g.after) shown.splice(shown.findIndex(([x]) => x.name === g.after) + 1, 0, [g, gi]); });
    shown.forEach(([g, gi]) => {
      h += `<div class="grp"><h4>${esc(g.name)}${g.type === 'single' ? ' <span class="muted">(pick one)</span>' : g.join === 'and' ? ' <span class="muted">(needs all you pick)</span>' : ''}</h4>${g.note ? `<div class="muted small" style="margin:-2px 0 5px">${esc(g.note)}</div>` : ''}<div class="chips">` +
        g.options.map((o, oi) => `<span class="chip ${chipClass(sv[gi + ':' + oi])} ${inPreset.has(gi + ':' + oi) ? 'inp' : ''}" data-k="${gi}:${oi}" data-single="${g.type === 'single' ? gi : ''}" ${Array.isArray(o.and) ? 'data-only="1" ' : ''}title="${esc(o.re)}">${esc(o.label)}${Array.isArray(o.and) ? '' : signs(sv[gi + ':' + oi])}</span>`).join('') + '</div></div>';
    });
    h += `<div class="grp"><h4>Custom terms</h4><input id="rxCustom" placeholder="e.g. lacquered|ruby  (separate with |)" value="${esc(sv.custom || '')}"></div>`;
    h += `<div class="grp"><h4>Exclude</h4><input id="rxExcl" placeholder="e.g. quiver  → adds a !quiver filter" value="${esc(sv.excl || '')}"></div>`;
    $('#rxVendor').innerHTML = h;

    const sr = this.sel.relic;
    let r = `<div class="muted small"><b>+</b> looks for a relic mod, <b>−</b> rules it out. Clicking the name goes through both; a right click rules out. "Any of" highlights relics with at least one of the wanted mods; "All of" needs every one on the same relic.</div>
      <div class="seg" style="margin-top:6px"><button data-j="any" class="${sr._join !== 'all' ? 'on' : ''}">Any of</button><button data-j="all" class="${sr._join === 'all' ? 'on' : ''}">All of</button></div>`;
    for (const kind of ['prefix', 'suffix']) {
      r += `<div class="grp"><h4>${kind === 'prefix' ? 'Prefixes' : 'Suffixes'}</h4><div class="chips">` +
        this.relics.map((m, i) => (m.kind === kind ? `<span class="chip ${chipClass(sr[i])}" data-r="${i}" title="${esc(m.re)}">${esc(m.mod.replace(/#/g, 'x'))}<span class="sz">${m.sizes.map((s) => s[0]).join('/')}</span>${signs(sr[i])}</span>` : '')).join('') + '</div></div>';
    }
    r += `<div class="muted small">S/M/L = small, medium, large relic.</div>`;
    $('#rxRelic').innerHTML = r;
    this.renderOpenMap();

    // presets replace the whole button selection (custom terms and exclusions stay)
    $$('#rxVendor .chip.preset').forEach((c) => (c.onclick = () => {
      const name = c.dataset.p, was = this.activePreset();
      // what is ruled out stays, like the Exclude box; what is asked for is replaced
      Object.keys(sv).forEach((x) => { if (/^\d+:\d+$/.test(x) && sv[x] !== OUT) delete sv[x]; });
      if (was !== name) this.presetKeys(name).forEach((k) => (sv[k] = true));
      this.renderLists(); this.update();
    }));
    const redraw = () => { this.renderLists(); this.update(); };
    $$('#rxVendor .chip[data-k]').forEach((c) => wireChip(c, { sel: sv, key: c.dataset.k, single: c.dataset.single, only: !!c.dataset.only, done: redraw }));
    $('#rxCustom').oninput = (e) => { sv.custom = e.target.value; this.update(); };
    $('#rxExcl').oninput = (e) => { sv.excl = e.target.value; this.update(); };
    $$('#rxRelic .chip').forEach((c) => wireChip(c, { sel: sr, key: c.dataset.r, done: redraw }));
    $$('#rxRelic [data-j]').forEach((b) => (b.onclick = () => { sr._join = b.dataset.j; this.renderLists(); this.update(); }));
  },
  // "Group|Label" entries of a preset → button keys "groupIndex:optionIndex"
  presetKeys(name) {
    const V = this.vendor, out = [];
    for (const ref of V.presets?.[name] || []) {
      const [gn, label] = ref.split('|'), gi = V.groups.findIndex((g) => g.name === gn), oi = gi >= 0 ? V.groups[gi].options.findIndex((o) => o.label === label) : -1;
      if (oi >= 0) out.push(gi + ':' + oi);
    }
    return out;
  },
  // the preset whose buttons exactly match the current selection (if any)
  activePreset() {
    const cur = Object.keys(this.sel.vendor).filter((k) => /^\d+:\d+$/.test(k) && this.sel.vendor[k] === true).sort().join(',');
    if (!cur) return null;
    return Object.keys(this.vendor.presets || {}).find((n) => this.presetKeys(n).sort().join(',') === cur) || null;
  },
  build() {
    if (this.maps[this.mode]) return search(this.maps[this.mode].groups, this.sel[this.mode]);
    if (this.mode === 'vendor') {
      // Mods are "any of". The item types group ("types": true) works on top of that: with mods picked, picking some weapon
      // types hides the weapons you did not pick (a "!" term), while armour and jewellery with the mods still show.
      // With no mods picked, the types are simply highlighted.
      // An option with "and": [...] needs all of its terms on the same item (the game ANDs separate quoted terms), so it narrows
      // whatever else is picked instead of adding to it. It is for the combinations that matter, like a flask with two good stats.
      const V = this.vendor, sv = this.sel.vendor, parts = [], types = [], ands = [], ruled = [];
      Object.keys(sv).forEach((k) => {
        if (!sv[k] || !/^\d+:\d+$/.test(k)) return;
        const [gi, oi] = k.split(':').map(Number), g = V.groups[gi], o = g?.options[oi];
        if (!o) return;
        if (sv[k] === OUT) ruled.push(o.re);
        else (Array.isArray(o.and) || g.join === 'and' ? ands : g.types ? types : parts).push(o); // a group with join "and": everything picked in it is needed together
      });
      const mods = parts.map((o) => o.re);
      // the game ANDs quoted terms, so "needs all" stats on top of other picks would ask for one item that has both (a flask with +skills: nothing
      // matches). So with other picks too, those stats are highlighted like the rest (any of), and the note under the text says so. Alone they need all.
      this.mixed = false;
      if (ands.length && (mods.length || types.length || sv.custom)) { this.mixed = true; mods.push(...ands.flatMap((o) => (Array.isArray(o.and) ? o.and : [o.re]))); ands.length = 0; }
      if (sv.custom) mods.push(...sv.custom.split('|').map((s) => s.trim()).filter(Boolean));
      const pickedWeapons = types.filter((o) => o.weapon);
      let hide = [];
      if (mods.length && pickedWeapons.length) {
        const tg = V.groups.find((g) => g.types);
        // picking "Sword" keeps both kinds of sword, and picking one kind must not hide it through "Sword"
        const kin = (a, b) => a.of === b.label || b.of === a.label;
        hide = tg.options.filter((o) => o.weapon && !types.includes(o) && !pickedWeapons.some((p) => kin(o, p))).map((o) => o.re);
        mods.push(...types.filter((o) => !o.weapon).map((o) => o.re)); // a picked focus, quiver ... is highlighted along with the mods
      } else mods.push(...types.map((o) => o.re));
      const uniq = [...new Set(mods)];
      const all = [...new Set(ands.flatMap((o) => (Array.isArray(o.and) ? o.and : [o.re])))].map((t) => `"${t}"`);
      const ex = (sv.excl || '').split('|').map((x) => x.trim()).filter(Boolean);
      const not = [...new Set([...ex, ...ruled, ...hide])]; // everything left out goes in one "!" term: it is shorter
      return [not.length ? `"!${not.join('|')}"` : '', uniq.length ? `"${uniq.join('|')}"` : '', ...all].filter(Boolean).join(' ');
    }
    const sr = this.sel.relic, of = (state) => this.relics.filter((_, i) => sr[i] === state).map((m) => m.re);
    const want = of(true), not = of(OUT);
    const wanted = sr._join === 'all' ? want.map((p) => `"${p}"`) : want.length ? [`"${want.join('|')}"`] : [];
    return [...(not.length ? [`"!${not.join('|')}"`] : []), ...wanted].join(' ');
  },
  update() {
    store.set('rxSel', this.sel);
    const s = this.build();
    $('#rxString').textContent = s || 'Pick options below…';
    const l = $('#rxLen'); l.textContent = s ? `${s.length} / 250 characters` : ''; l.classList.toggle('over', s.length > 250);
    $('#rxTrade').classList.toggle('hidden', this.mode !== 'waystone'); // only the Waystones page can be searched on the trade site
    const mn = $('#rxMixed'); if (mn) { mn.classList.toggle('hidden', !(this.mode === 'vendor' && this.mixed && s)); }
    this.drawSaved();
    this.syncButton();
  },
  // the Waystones page's marks as a search on the trade site, opened in the browser: − mods left out, + mods required, the picked minimums
  async searchTrade() {
    const stats = await api.priceData('stats');
    if (!stats.ok) { toast('Could not load the trade site’s mod list: ' + stats.error); return; }
    const explicit = stats.data.result.find((g) => g.id === 'explicit')?.entries || [];
    const build = (limit) => tradeQuery(this.maps.waystone.groups, this.sel.waystone || {}, explicit, limit);
    const first = build(Infinity);
    if (!first.asked) { toast('Mark some mods with − or + or pick a minimum first: the search is what you marked'); return; }
    toast('Asking the trade site…');
    // the site refuses a search with too many mods: the ones that matter most are kept (see trade.js)
    const { found, error } = await fitSearch(first.total, build, (query) => api.priceSearch(query));
    if (!found) { toast('The trade site did not answer: ' + error + (/too complex/i.test(error) ? ' Not even a few mods fit: try fewer marks.' : '')); return; }
    const { answer, built } = found;
    api.priceSite(answer.url);
    this.unsent = new Set(built.unsent); this.renderOpenMap(); // the marks the search left out are drawn dashed
    toast((answer.total ? answer.total + ' waystones listed' : 'Nothing listed with these marks') + (built.unsent.length ? ' · ' + built.unsent.length + ' marks left out (dashed): the site takes only a few filters' : ''));
  },
  // compact mode: a copy button in the header, only while something is picked
  syncButton() {
    if (!this.vendor) return;
    const s = this.build(), b = $('#btnRx');
    b.classList.toggle('hidden', !(peers.Compact.on && s));
    peers.sendHotRect();
    $('#rxTip').innerHTML = `<b>Copy Regex</b><code>${esc(s)}</code><p>Click the button to copy it, then paste it into the in-game search.</p><button class="rxgo" type="button">Custom regex</button>`;
  }
};
// your own presets (presets.js) and the waystone and tablet pages (maps.js): mixed on, so `this` there is the Regex tool
Object.assign(Regex, createSavedPresets(), createMapPages());
return Regex;
}
