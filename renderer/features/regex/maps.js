// The Regex tool's Waystones and Tablets pages (data/waystones.json, built by scripts/waystone-mods.js): what the picks make as a
// search, and how the pages are drawn. The methods at the end are mixed onto the Regex object: `this` is the Regex tool.
import { $$, esc } from '../../lib/dom.js';
import { OUT, chipClass, signs, wireChip } from './picks.js';
import { checkWaystone } from './check.js';
import { FREE_FILTERS, filterCount } from './trade.js';

export const MAP_PAGES = { waystone: '#rxWaystone', tablet: '#rxTablet' };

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

// the dots (data/waystones.json "tone"): red is bad for nearly every build, amber bad if it hits your weak spot, green is a number where more is better
const TONE = { bad: 'Bad for almost every build', warn: 'Bad if it hits your weak spot', good: 'More is better' };
const tone = (t) => (TONE[t] ? ` data-tone="${t}"` : '');
const why = (t) => (TONE[t] ? TONE[t] + '\n' : '');

const SKIPPED = 'Not in the trade search: the site takes only a few filters (it takes more when you are logged in there)\n';
const chip = (g, gi, o, oi, sel, unsent) => `<span class="chip ${chipClass(sel[gi + ':' + oi])}${unsent?.has(gi + ':' + oi) ? ' unsent' : ''}"${tone(o.tone)} data-k="${gi}:${oi}" data-use="${g.use}" data-single="${g.use === 'min' ? gi : ''}" title="${esc((unsent?.has(gi + ':' + oi) ? SKIPPED : '') + why(o.tone) + (o.text || o.re))}">${esc(o.label)}${MODS.includes(g.use) ? signs(sel[gi + ':' + oi]) : ''}</span>`;

const group = (g, gi, sel, unsent) => {
  const [before, after] = HEAD[g.use];
  return `<div class="grp"><h4${tone(g.tone)} title="${esc(why(g.tone))}">${before}: ${esc(g.name)}<span class="muted">${after}</span></h4><div class="chips">${g.options.map((o, oi) => chip(g, gi, o, oi, sel, unsent)).join('')}</div></div>`;
};

const box = (title, id, value, placeholder) => `<div class="grp"><h4>${title}</h4><input class="${id}" placeholder="${placeholder}" value="${esc(value || '')}"></div>`;

// the key to the dots and the button that rules out the red ones (or takes them back when all are ruled out): a line of its own, Waystones only
const LEGEND = (count) => `<div class="rxkey small muted"><span data-tone="bad">bad for nearly everyone</span><span data-tone="warn">depends on your build</span><span data-tone="good">more is better</span>${count}<button class="rxbad" type="button" title="Marks − on every red one, or clears them when they all are">− the red ones</button></div>`;

// unsent: a Set of the keys of marked buttons that the last trade search left out (drawn dashed)
// "7 / 12 filters", and past the 12 the trade site takes from someone who is not logged in, what to do
const filterLine = (n) => (n > FREE_FILTERS
  ? `<span class="rxcount over" title="The trade site takes ${FREE_FILTERS} filters when you are not logged in; the rest are left out of the search (dashed) unless you log in on the trade site">${n} / ${FREE_FILTERS} filters · log in on the trade site for the rest</span>`
  : n ? `<span class="rxcount" title="The trade site takes ${FREE_FILTERS} filters when you are not logged in; more when you are">${n} / ${FREE_FILTERS} filters</span>` : '');

export function pageHtml(mode, groups, sel, unsent) {
  const join = `<div class="seg" style="margin-top:6px"><button data-j="any" title="At least one of the mods you look for (+)" class="${sel._join !== 'all' ? 'on' : ''}">Any of</button><button data-j="all" title="Every mod you look for (+)" class="${sel._join === 'all' ? 'on' : ''}">All of</button></div>`;
  return `${mode === 'waystone' ? LEGEND(filterLine(filterCount(groups, sel))) : ''}${join}` + shown(groups, sel).map(([g, gi]) => group(g, gi, sel, unsent)).join('')
    + box('Custom terms', 'rxc', sel.custom, 'also look for (separate with |)') + box('Exclude', 'rxx', sel.excl, 'also leave out (separate with |)');
}

// every red mod of the page marked −; when all are already, they are cleared instead
export function ruleOutBad(groups, sel) {
  const keys = groups.flatMap((g, gi) => (g.use === 'avoid' ? g.options.map((o, oi) => (o.tone === 'bad' ? gi + ':' + oi : '')) : [])).filter(Boolean);
  const all = keys.length > 0 && keys.every((k) => sel[k] === OUT);
  for (const k of keys) { if (all) delete sel[k]; else sel[k] = OUT; }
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
      document.querySelector(id).innerHTML = pageHtml(mode, this.maps[mode].groups, sel, this.unsent);
      const redraw = () => { this.unsent = null; this.renderMap(mode, id); this.update(); }; // a changed mark is a new search
      $$(id + ' .chip[data-k]').forEach((c) => {
        const { k: key, use, single } = c.dataset;
        wireChip(c, { sel, key, single, first: FIRST[use], only: !MODS.includes(use), done: redraw });
      });
      $$(id + ' .rxbad').forEach((b) => (b.onclick = () => { ruleOutBad(this.maps[mode].groups, sel); redraw(); }));
      $$(id + ' [data-j]').forEach((b) => (b.onclick = () => { sel._join = b.dataset.j; redraw(); }));
      $$(id + ' .rxc').forEach((i) => (i.oninput = () => { sel.custom = i.value; this.update(); }));
      $$(id + ' .rxx').forEach((i) => (i.oninput = () => { sel.excl = i.value; this.update(); }));
    },
  };
}
