// The Regex tool's Waystones and Tablets pages (data/waystones.json, built by scripts/waystone-mods.js): what the picks make as a
// search, and how the pages are drawn. The methods at the end are mixed onto the Regex object: `this` is the Regex tool.
import { $$, esc } from '../../lib/dom.js';

export const MAP_PAGES = { waystone: '#rxWaystone', tablet: '#rxTablet' };

const NOTE = {
  waystone: 'Press the mods your build cannot run: the search then leaves out every waystone that has one of them. The minimums keep only the waystones that pay enough.',
  tablet: 'Pick the tablet kinds and the mods you want. “Any of” highlights tablets with at least one of the mods; “All of” needs every one on the same tablet.',
};
const HEAD = { avoid: ['Rule out', ''], min: ['At least', ' (pick one)'], type: ['Kind', ''], want: ['Mods', ''] };
const KEY = /^\d+:\d+$/;

const words = (text) => (text || '').split('|').map((s) => s.trim()).filter(Boolean);
const quoted = (term) => `"${term}"`;

// The search for what is picked. Each quoted term has to match (the game ANDs them), "|" is either, "!" leaves items out.
export function search(groups, sel) {
  const picked = (use) => groups.flatMap((g, gi) => (g.use === use ? g.options.filter((_, oi) => sel[gi + ':' + oi]) : [])).map((o) => o.re);
  const not = [...new Set([...picked('avoid'), ...words(sel.excl)])];
  const want = [...new Set([...picked('want'), ...words(sel.custom)])];
  const either = (list) => (list.length ? [quoted(list.join('|'))] : []);
  return [
    ...(not.length ? [quoted('!' + not.join('|'))] : []),
    ...either(picked('type')),
    ...picked('min').map(quoted),
    ...(sel._join === 'all' ? want.map(quoted) : either(want)),
  ].join(' ');
}

// the groups to show: a tablet kind's mods only while it is picked, or nothing is, or one of its mods still is
export function shown(groups, sel) {
  const types = groups.flatMap((g, gi) => (g.use === 'type' ? g.options.filter((_, oi) => sel[gi + ':' + oi]).map((o) => o.label) : []));
  const held = (gi) => Object.keys(sel).some((k) => sel[k] && KEY.test(k) && k.startsWith(gi + ':'));
  return groups.map((g, gi) => [g, gi]).filter(([g, gi]) => !g.for || !types.length || types.includes(g.for) || held(gi));
}

const chip = (g, gi, o, oi, sel) => `<span class="chip ${g.use === 'avoid' ? 'no' : ''} ${sel[gi + ':' + oi] ? 'on' : ''}" data-k="${gi}:${oi}" data-single="${g.use === 'min' ? gi : ''}" title="${esc(o.text || o.re)}">${esc(o.label)}</span>`;

const group = (g, gi, sel) => {
  const [before, after] = HEAD[g.use];
  return `<div class="grp"><h4>${before}: ${esc(g.name)}<span class="muted">${after}</span></h4><div class="chips">${g.options.map((o, oi) => chip(g, gi, o, oi, sel)).join('')}</div></div>`;
};

const box = (title, id, value, placeholder) => `<div class="grp"><h4>${title}</h4><input class="${id}" placeholder="${placeholder}" value="${esc(value || '')}"></div>`;

export function pageHtml(mode, groups, sel) {
  const join = mode === 'tablet' ? `<div class="seg" style="margin-top:6px"><button data-j="any" class="${sel._join !== 'all' ? 'on' : ''}">Any of</button><button data-j="all" class="${sel._join === 'all' ? 'on' : ''}">All of</button></div>` : '';
  return `<div class="muted small">${NOTE[mode]}</div>${join}` + shown(groups, sel).map(([g, gi]) => group(g, gi, sel)).join('')
    + box('Custom terms', 'rxc', sel.custom, 'also look for (separate with |)') + box('Exclude', 'rxx', sel.excl, 'also leave out (separate with |)');
}

export function createMapPages() {
  return {
    maps: { waystone: { groups: [] }, tablet: { groups: [] } },
    // the page is drawn when it is the one open, and not before
    renderOpenMap() {
      if (MAP_PAGES[this.mode]) this.renderMap(this.mode, MAP_PAGES[this.mode]);
    },
    renderMap(mode, id) {
      const sel = this.sel[mode];
      document.querySelector(id).innerHTML = pageHtml(mode, this.maps[mode].groups, sel);
      $$(id + ' .chip[data-k]').forEach((c) => (c.onclick = () => this.pickMap(mode, id, c.dataset.k, c.dataset.single)));
      $$(id + ' [data-j]').forEach((b) => (b.onclick = () => { sel._join = b.dataset.j; this.renderMap(mode, id); this.update(); }));
      $$(id + ' .rxc').forEach((i) => (i.oninput = () => { sel.custom = i.value; this.update(); }));
      $$(id + ' .rxx').forEach((i) => (i.oninput = () => { sel.excl = i.value; this.update(); }));
    },
    // press a button; in a "pick one" group it takes the place of the other one
    pickMap(mode, id, key, single) {
      const sel = this.sel[mode], was = sel[key];
      if (single) Object.keys(sel).forEach((k) => { if (k.startsWith(single + ':')) delete sel[k]; });
      if (was) delete sel[key]; else sel[key] = true;
      this.renderMap(mode, id); this.update();
    },
  };
}
