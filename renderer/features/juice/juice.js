// Juice: ticking a step off should feel good. A step that turns done gets a short flourish (a tick with sparks, a flash, a glow when a zone is finished).
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $ } from '../../lib/dom.js';

export function createJuice() {
// ═════════════════════════════════════════════════════════════════════════
// JUICE — ticking a step off should feel good. Whatever ticks it (a click, or the game log by itself), a step that turns
// done gets a short flourish: its circle flips over to a tick with a ring and a few sparks, the row flashes green, a map
// node pops and sends out a ring, the count ("3 of 8 done") bumps, and finishing a zone's steps gives the whole list a glow.
// It watches the page instead of being called from every place that ticks, so nothing can be forgotten. A list that is
// drawn for the first time, or another zone's list, plays nothing: only a change in front of you does.
// ═════════════════════════════════════════════════════════════════════════
const Juice = {
  reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  // watch the done state of the items under root; opt.burst(el) adds the extras, opt.after(count, sameList) runs after each look
  watch(root, pick, opt = {}) {
    if (!root) return;
    let seen = new Set(), ids = null, queued = false;
    const key = (e) => (e.dataset.id !== undefined ? e.dataset.id : 'g' + e.dataset.gi);
    const isDone = opt.done || ((e) => e.classList.contains('done'));
    const sweep = () => {
      queued = false;
      const els = [...root.querySelectorAll(pick)], cur = new Set(els.map(key));
      const same = !!ids && cur.size > 0 && [...cur].filter((k) => ids.has(k)).length >= Math.max(1, cur.size / 2);
      ids = cur;
      let popped = 0;
      if (!same) seen = new Set(els.filter(isDone).map(key)); // another list: nothing to celebrate
      else for (const e of els) { const k = key(e); if (!isDone(e)) seen.delete(k); else if (!seen.has(k)) { seen.add(k); if (this.pop(e, popped, opt)) popped++; } }
      if (opt.after) opt.after(popped, same);
    };
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(sweep); } }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    sweep();
  },
  pop(e, n, opt) {
    if (document.hidden || document.body.classList.contains('collapsed') || this.reduced() || n > 7) return false; // a pile of ticks at once (the log catching up): the first few play, in turn
    const d = n * 0.09;
    e.style.setProperty('--d', d + 's'); e.classList.add('just');
    const extra = opt.burst && opt.burst(e, d);
    setTimeout(() => { e.classList.remove('just'); e.style.removeProperty('--d'); if (extra) extra.remove(); }, 1500 + d * 1000);
    return true;
  },
  // six sparks flying out from the step's circle
  sparks(li, d) {
    const b = document.createElement('span'); b.className = 'tkburst'; b.style.setProperty('--d', d + 's'); b.setAttribute('aria-hidden', 'true');
    b.innerHTML = [0, 60, 120, 180, 240, 300].map((a) => '<i style="--a:' + (a + 15) + 'deg"></i>').join('');
    li.appendChild(b); return b;
  },
  // a ring spreading out from a map node
  ring(g, d) {
    const r = g.querySelector('.ring'); if (!r) return null;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'tkring'); c.setAttribute('cx', r.getAttribute('cx')); c.setAttribute('cy', r.getAttribute('cy')); c.style.setProperty('--d', d + 's');
    g.appendChild(c); return c;
  },
  // the step card at the top (the only place you see steps in compact mode, where the list is hidden): it slides up with a green
  // glow, and a tick badge pops on it with sparks. Whether you clicked the card or the log ticked a step, the card you see now is the answer
  card() {
    const c = document.querySelector('#nextStep .nx:not(.opt):not(.mapnow)');
    if (!c || document.hidden || document.body.classList.contains('collapsed') || this.reduced()) return;
    c.querySelectorAll('.tkchk, .tkburst').forEach((x) => x.remove());
    const chk = document.createElement('span'); chk.className = 'tkchk'; chk.textContent = '✓'; chk.setAttribute('aria-hidden', 'true');
    c.classList.remove('nxjust'); void c.offsetWidth; c.classList.add('nxjust'); c.appendChild(chk);
    const sp = this.sparks(c, 0);
    setTimeout(() => { c.classList.remove('nxjust'); chk.remove(); sp.remove(); }, 1300);
  },
  init() {
    let finished = null;
    this.watch($('#route'), 'li[data-id]', {
      burst: (li, d) => this.sparks(li, d),
      after: (popped, same) => {
        const box = $('#routeBox'), fin = !!box?.classList.contains('finished');
        if (same && popped && fin && finished === false && !this.reduced()) { box.classList.add('celebrate'); setTimeout(() => box.classList.remove('celebrate'), 1700); }
        if (same && popped) this.card();
        finished = fin;
      },
    });
    this.watch($('#buffs'), 'li[data-id]', {});
    this.watch($('#map'), '.node[data-gi]', { done: (g) => /\b(done|recdone|complete)\b/.test(g.getAttribute('class') || ''), burst: (g, d) => this.ring(g, d) });
    // the count bumps when it changes
    const n = $('#routeN'); let last = n ? n.textContent : '';
    if (n) new MutationObserver(() => { if (n.textContent !== last) { const had = last; last = n.textContent; if (had && n.textContent && !this.reduced()) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); setTimeout(() => n.classList.remove('bump'), 500); } } }).observe(n, { childList: true, characterData: true, subtree: true });
  },
};
return Juice;
}
