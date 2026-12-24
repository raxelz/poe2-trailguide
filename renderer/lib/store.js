// What the page remembers between runs (localStorage, as JSON). `createStore` takes the storage so a test can give it a fake one.
export const createStore = (storage = () => localStorage) => ({
  get(k, d) { try { const v = storage().getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { storage().setItem(k, JSON.stringify(v)); } catch {} },
});
export const store = createStore();
