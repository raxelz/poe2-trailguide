// The rules of the Money guide: what counts as done, learned, earned. Plain functions over the saved state
// ({ status, steps, quiz, log, stash }) and a way from data/money.json: nothing here touches the page.
export const skipped = (st, p) => st.status[p.id] === 'skip';
export function prog(st, p) { const n = (p.steps || []).length; let d = 0; for (let i = 0; i < n; i++) if (st.steps[p.id + ':' + i]) d++; return { d, n }; }
export function finished(st, p) { const { d, n } = prog(st, p); return n > 0 && d === n; }
export function learned(st, p) { const q = p.quiz || []; return q.length > 0 && q.every((_, i) => st.quiz[p.id + ':' + i]); }
export function firstOpenQ(st, p) { const q = p?.quiz || []; const i = q.findIndex((_, k) => !st.quiz[p.id + ':' + k]); return i < 0 ? 0 : i; }
export function earned(st, id, since) { return st.log.filter((x) => (!id || x.id === id) && (!since || x.t >= since)).reduce((s, x) => s + x.div, 0); }
// what the things you say you have are worth now (rowOf: an item's name → its market row, or nothing)
export function stashOf(st, p, rowOf) { let s = 0; (p.items || []).forEach((it, j) => { const n = +st.stash[p.id + '|' + j] || 0, r = n && rowOf(it.name); if (r) s += n * r.v; }); return s; }
// the way to suggest: one you started, else the first not done and not hidden (quick ones first)
export function next(st, plays) {
  const open = plays.filter((p) => !skipped(st, p) && !finished(st, p));
  return open.find((p) => prog(st, p).d) || open.find((p) => p.glance?.effort === 'Quick') || open[0] || null;
}
