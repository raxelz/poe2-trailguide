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
