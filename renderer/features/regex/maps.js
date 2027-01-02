// The Regex tool's Waystones and Tablets pages (data/waystones.json, built by scripts/waystone-mods.js): what the picks make as a
// search, and how the pages are drawn. The methods at the end are mixed onto the Regex object: `this` is the Regex tool.
import { $$, esc } from '../../lib/dom.js';
import { OUT, chipClass, signs, wireChip } from './picks.js';
import { checkWaystone } from './check.js';

export const MAP_PAGES = { waystone: '#rxWaystone', tablet: '#rxTablet' };

const NOTE = {
  waystone: 'Press <b>−</b> on the mods your build cannot run: every waystone with one is left out. <b>+</b> requires a mod instead. Clicking the name goes through both; a right click requires. “Any of” and “All of” are for the required mods. The waystone check key (⚙ → Hotkeys) judges the hovered waystone by these marks.',
  tablet: 'Pick the tablet kinds, then <b>+</b> on the mods you want and <b>−</b> on those to rule out. Clicking the name goes through both; a right click rules out. “Any of” highlights tablets with at least one wanted mod; “All of” needs every one.',
};
const MODS = ['avoid', 'want']; // the groups whose buttons can be asked for or ruled out; the rest are only asked for
const FIRST = { avoid: OUT }; // what the first click does, where it is not "look for it"
const HEAD = { avoid: ['Mods', ''], min: ['At least', ' (pick one)'], type: ['Kind', ''], want: ['Mods', ''] };
const KEY = /^\d+:\d+$/;

const words = (text) => (text || '').split('|').map((s) => s.trim()).filter(Boolean);
const quoted = (term) => `"${term}"`;

// The search for what is picked. Each quoted term has to match (the game ANDs them), "|" is either, "!" leaves items out.
export function search(groups, sel) {
  const picked = (uses, is) => groups.flatMap((g, gi) => (uses.includes(g.use) ? g.options.filter((_, oi) => is(sel[gi + ':' + oi])) : [])).map((o) => o.re);
  const asked = (use) => picked([use], (state) => state === true);
  const not = [...new Set([...picked(MODS, (state) => state === OUT), ...words(sel.excl)])];
  const want = [...new Set([...MODS.flatMap(asked), ...words(sel.custom)])];
  const either = (list) => (list.length ? [quoted(list.join('|'))] : []);
  return [
    ...(not.length ? [quoted('!' + not.join('|'))] : []),
    ...either(asked('type')),
    ...asked('min').map(quoted),
    ...(sel._join === 'all' ? want.map(quoted) : either(want)),
  ].join(' ');
}

// the groups to show: a tablet kind's mods only while it is picked, or nothing is, or one of its mods still is
export function shown(groups, sel) {
  const types = groups.flatMap((g, gi) => (g.use === 'type' ? g.options.filter((_, oi) => sel[gi + ':' + oi]).map((o) => o.label) : []));
  const held = (gi) => Object.keys(sel).some((k) => sel[k] && KEY.test(k) && k.startsWith(gi + ':'));
  return groups.map((g, gi) => [g, gi]).filter(([g, gi]) => !g.for || !types.length || types.includes(g.for) || held(gi));
}

const chip = (g, gi, o, oi, sel) => `<span class="chip ${chipClass(sel[gi + ':' + oi])}" data-k="${gi}:${oi}" data-use="${g.use}" data-single="${g.use === 'min' ? gi : ''}" title="${esc(o.text || o.re)}">${esc(o.label)}${MODS.includes(g.use) ? signs(sel[gi + ':' + oi]) : ''}</span>`;

const group = (g, gi, sel) => {
  const [before, after] = HEAD[g.use];
  return `<div class="grp"><h4>${before}: ${esc(g.name)}<span class="muted">${after}</span></h4><div class="chips">${g.options.map((o, oi) => chip(g, gi, o, oi, sel)).join('')}</div></div>`;
};

const box = (title, id, value, placeholder) => `<div class="grp"><h4>${title}</h4><input class="${id}" placeholder="${placeholder}" value="${esc(value || '')}"></div>`;

export function pageHtml(mode, groups, sel) {
  const join = `<div class="seg" style="margin-top:6px"><button data-j="any" class="${sel._join !== 'all' ? 'on' : ''}">Any of</button><button data-j="all" class="${sel._join === 'all' ? 'on' : ''}">All of</button></div>`;
  return `<div class="muted small">${NOTE[mode]}</div>${join}` + shown(groups, sel).map(([g, gi]) => group(g, gi, sel)).join('')
    + box('Custom terms', 'rxc', sel.custom, 'also look for (separate with |)') + box('Exclude', 'rxx', sel.excl, 'also leave out (separate with |)');
}

export function createMapPages() {
  return {
    maps: { waystone: { groups: [] }, tablet: { groups: [] } },
    // the waystone check key: what the marks on the Waystones page say about a copied waystone
    checkWaystone(text) {
      return checkWaystone(text, this.maps.waystone.groups, this.sel.waystone || {});
    },
    // the page is drawn when it is the one open, and not before
    renderOpenMap() {
      if (MAP_PAGES[this.mode]) this.renderMap(this.mode, MAP_PAGES[this.mode]);
    },
    renderMap(mode, id) {
      const sel = this.sel[mode];
      document.querySelector(id).innerHTML = pageHtml(mode, this.maps[mode].groups, sel);
      const redraw = () => { this.renderMap(mode, id); this.update(); };
      $$(id + ' .chip[data-k]').forEach((c) => {
        const { k: key, use, single } = c.dataset;
        wireChip(c, { sel, key, single, first: FIRST[use], only: !MODS.includes(use), done: redraw });
      });
      $$(id + ' [data-j]').forEach((b) => (b.onclick = () => { sel._join = b.dataset.j; redraw(); }));
      $$(id + ' .rxc').forEach((i) => (i.oninput = () => { sel.custom = i.value; this.update(); }));
      $$(id + ' .rxx').forEach((i) => (i.oninput = () => { sel.excl = i.value; this.update(); }));
    },
  };
}
