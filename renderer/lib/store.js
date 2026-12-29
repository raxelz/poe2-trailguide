// What the page remembers between runs (localStorage, as JSON). `createStore` takes the storage so a test can give it a fake one.
export const createStore = (storage = () => localStorage) => {
  let replaced = false;
  // every saved entry, as the text it is stored as
  const dump = () => { const s = storage(); return Object.fromEntries(Array.from({ length: s.length }, (_, i) => [s.key(i), s.getItem(s.key(i))])); };
  const write = (entries) => { const s = storage(); s.clear(); for (const [k, v] of Object.entries(entries)) s.setItem(k, v); };
  return {
    get(k, d) { try { const v = storage().getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { if (replaced) return; try { storage().setItem(k, JSON.stringify(v)); } catch {} },
    dump,
    // put these in place of everything saved (a restored backup). After this `set` does nothing: the page is about to be reloaded, and what
    // it still holds in memory is the old data. False, with nothing changed, when they do not fit.
    replace(entries) {
      const before = dump();
      try { write(entries); } catch { write(before); return false; }
      replaced = true;
      return true;
    },
  };
};
export const store = createStore();
