// A farming route on a league page of the Atlas: numbered steps that put advice on the tree (which passive to take, which choice to make, and why) and tick off what you do
// in the game (tablets, waystone, building the Temple). The tree shows the route: numbers on the nodes, a star where the guides agree, the choice under the node.
// The methods are mixed onto the Atlas object: `this` is the Atlas tab. The route itself is `route` of a page in data/atlas.json.
import { $$, esc } from '../../lib/dom.js';
import { marksOf } from './tree.js';

const nz = (x) => String(x).replace(/’/g, "'");

// the first node of a page's tree with this name (a small passive that sits on the tree many times has no single node)
function nodeOf(tree, name) {
  const all = (tree?.nodes || []).filter((n) => n[1] && nz(n[1]) === nz(name));
  return all.length === 1 ? all[0] : null;
}

// "Choose Amanamu or Ulaman" -> the choices of the node that the advice names
const advised = (node, advice) => (node?.[6] || []).map(([c]) => c).filter((c) => advice && nz(advice).includes(nz(c)));

export function createAtlasRoute() {
  return {
    // the key of a thing to do in the game (no passive to take): ticked in the list, saved like the passives you take
    todoKey(m, si, j) { return m.id + '|route|' + si + '|' + j; },
    // the route with what you have done: for each step its passives (with the choice you made and the one it names) and its things to do
    routeSteps(m) {
      const tree = this.treeOf(m), marks = tree ? marksOf(m, tree.nodes) : new Map();
      return (m.route.steps || []).map((s, si) => {
        const take = (s.take || []).map(([name, advice, why]) => {
          const node = nodeOf(tree, name), mark = node && marks.get(node[0]);
          const want = advised(node, advice), mine = mark?.choices ? node[6].find((_, i) => this.isChosen(mark, i))?.[0] : '';
          const on = !!(mark && this.isMarked(mark)) && (!want.length || !mine || want.includes(mine));
          return { name, advice, why, node, mark, want, mine, on, off: !!mark && this.isMarked(mark) && !on };
        });
        const todo = (s.todo || []).map(([label, text], j) => ({ label, text, key: this.todoKey(m, si, j), on: !!this.taken[this.todoKey(m, si, j)] }));
        return { ...s, si, took: take, did: todo, done: take.every((t) => t.on) && todo.every((t) => t.on) };
      });
    },
    // one passive of a step: its number on the tree, what to do there (a choice or just take it), why, and the choices to press
    routeRow(m, t, k) {
      const rec = t.node && t.mark?.pick ? (m.nodes || []).find((n) => m.id + '|' + n.name === t.mark.pick)?.options : null;
      const chips = t.node?.[6] ? `<div class="rchips">${t.node[6].map(([c], i) => {
        const o = rec?.[t.mark.choices[i]], star = t.want.includes(c) ? '★ ' : '', on = this.isChosen(t.mark, i);
        return `<button type="button" class="rchip${on ? ' on' : ''}${t.want.includes(c) ? ' adv' : ''}" data-rnode="${t.node[0]}" data-rchoice="${i}" aria-pressed="${on}"${o?.note ? ` title="${esc(o.note)}"` : ''}>${star}${esc(c)}</button>`;
      }).join('')}</div>` : '';
      const warn = t.off ? `<p class="atdo atgate">You chose ${esc(t.mine)}; this route says ${esc(t.want.join(' or '))}.</p>` : '';
      const press = t.node && !t.node[6] ? ` data-rnode="${t.node[0]}"` : '';
      return `<div class="atopt atli rrow${t.on ? ' on' : ''}"${press}><div class="aoh"><span class="rn">${t.on ? '✓' : k}</span><b>${esc(t.name)}</b>${t.node ? '' : '<em class="atrec" title="Not on this page\'s tree">not on the tree</em>'}${t.advice && !t.node?.[6] ? `<em class="atrec first">${esc(t.advice)}</em>` : ''}</div>`
        + `<div class="aos"><span>${esc(t.why || '')}</span></div>${chips}${warn}</div>`;
    },
    routeCard(m, s, cur, k0) {
      const open = s.si === cur, n = s.took.filter((t) => t.on).length + s.did.filter((t) => t.on).length, all = s.took.length + s.did.length;
      let k = k0;
      const rows = s.took.map((t) => this.routeRow(m, t, t.node ? ++k : '•')).join('');
      const todo = s.did.map((d) => `<div class="atopt atli rtodo${d.on ? ' on' : ''}" data-take="${esc(d.key)}"><div class="aoh"><i class="nd${d.on ? ' on' : ''}"></i><b>${esc(d.label)}</b></div><div class="aos"><span>${esc(d.text)}</span></div></div>`).join('');
      return `<details class="atstep${open ? ' cur' : ''}${s.done ? ' done' : ''}" data-step="${s.si}"${open ? ' open' : ''}><summary><span class="atsn">${s.done ? '✓' : s.si + 1}</span><b>${esc(s.title)}</b><small>${s.done ? 'done' : n + ' of ' + all}</small></summary>`
        + (s.why ? `<p class="atdo">${esc(s.why)}</p>` : '') + `<div class="atbranch">${rows}${todo}</div></details>`;
    },
    // the whole route: a line on where you are, the tree with the route on it, and the steps
    routeHtml(m) {
      const rt = m.route, steps = this.routeSteps(m), cur = steps.findIndex((s) => !s.done), total = steps.length, doneN = steps.filter((s) => s.done).length;
      const here = cur < 0 ? 'Every step is done.' : `Step ${cur + 1} of ${total}: <b>${esc(steps[cur].title)}</b>`;
      const bar = `<div class="rbar" role="img" aria-label="${doneN} of ${total} steps done"><i style="width:${Math.round((doneN / total) * 100)}%"></i></div>`;
      const source = rt.video ? `<p class="atsrc muted small">Route from ${rt.by ? esc(rt.by) + ': ' : ''}<a href="#" data-url="${esc(rt.video[1])}">${esc(rt.video[0])}</a>${rt.src ? '; ' + esc(rt.src) : ''}.</p>` : '';
      let k = 0;
      const cards = steps.map((s) => { const c = this.routeCard(m, s, cur, k); k += s.took.filter((t) => t.node).length; return c; }).join('');
      const onTree = steps.some((s) => s.took.some((t) => t.node));
      const tree = !this.treeOf(m) ? '' : onTree ? this.treeHtml(m, steps.map((s) => ({ take: s.took.filter((t) => t.node).map((t) => [null, t.name, t.advice]) })), cur, { numbered: true }) : this.treeHtml(m); // no passive in the route: the whole tree, as on the other pages
      return `<div class="atroute"><h4 class="atrefh"><span>${esc(rt.title)}</span> ${esc(rt.blurb || '')}</h4><p class="atdo rhere">${here}</p>${bar}`
        + (onTree ? tree : '') + cards + (onTree ? '' : tree) + (rt.tips || []).map((t) => `<p class="atdo attip">\u{1F4A1} ${esc(t)}</p>`).join('') + source + '</div>';
    },
    // the rows that name a passive: pressing a choice picks it, pressing the row takes the passive (the things to do are ticked by the list's own handler)
    bindRoute() {
      const m = this.page(); if (!m?.route) return;
      $$('#atBody .rchip').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); this.pickChoice(m, +b.dataset.rnode, +b.dataset.rchoice); }));
      $$('#atBody .rrow[data-rnode]').forEach((r) => (r.onclick = (e) => { if (e.target.closest('a, button')) return; this.pressNode(m, +r.dataset.rnode); }));
    },
  };
}
