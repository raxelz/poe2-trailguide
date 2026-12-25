import { $, $$ } from './dom.js';
import { store } from './store.js';

// What each tab does when it is opened, and when the clock says to refresh it.
// A tab registers itself with `register(id, { show, freshen })` (both optional); the tab bar and the refresh timer ask the registry, so a new
// tab is one `register` call and no `if` chain has to be found and edited.
export function createTabRegistry() {
  const byId = new Map();
  return {
    register(id, tab) { byId.set(id, tab); },
    has: (id) => byId.has(id),
    // the tab was opened: `ctx.again` is true when it was pressed while it was already the open one
    show(id, ctx = {}) { const t = byId.get(id); return t && t.show ? t.show(ctx) : undefined; },
    // the timer: whichever tab is open (isOpen(id)) and has something to refresh refreshes. Returns its id, or '' if none did.
    freshen(isOpen) {
      for (const [id, t] of byId) if (t.freshen && isOpen(id)) { t.freshen(); return id; }
      return '';
    },
  };
}

// The tab bar: pressing a tab lights it, shows its page and remembers it; the Tools switch and the cards on the Tools start page do the same by pressing the tab they name.
export function wireTabBar({ api, tabs }) {
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => {
    const again = $('#tab-' + b.dataset.tab)?.classList.contains('on'); // pressed while it is already the open tab
    $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
    $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
    // Regex and Timer are pages of the Tools tab: its button stays lit on all three, and the little switch on each page shows where you are
    $('#toolsTab').classList.toggle('on', ['tools', 'regex', 'timer'].includes(b.dataset.tab));
    $$('.toolsnav button').forEach((x) => x.classList.toggle('on', x.dataset.tool === b.dataset.tab));
    tabs.show(b.dataset.tab, { again });
    store.set('tab', b.dataset.tab);
  }));
  // the switch on the Tools pages, and the cards on its start page
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-tool]'); if (g) { $('#tabs [data-tab="' + g.dataset.tool + '"]')?.click(); return; }
    const u = e.target.closest('.tcard[data-url]'); if (u) api.open(u.dataset.url);
  });
}
