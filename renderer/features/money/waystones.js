// Normal waystones by tier, from the trade site (poe.ninja does not list them).
// One search for each of eight tiers, only when asked for (the trade site has strict limits, which the app keeps; up to a minute), the
// price of a tier being the middle of its five cheapest listings, in Exalted. Kept for an hour.
export const WS_TIERS = [16, 15, 14, 13, 12, 11, 10, 9];
// the prices are looked up by themselves while the Money tab is open: when there is no answer yet or it is older than an hour
// (and not within ten minutes of a failed try), one quiet search a tier in the background; the last answer stays on show meanwhile
export const WS_TTL = 60 * 60000, WS_RETRY = 10 * 60000;

// the search for the cheapest normal waystones of one tier
export const tierQuery = (t) => ({ query: { status: { option: 'available' }, stats: [{ type: 'and', filters: [] }], filters: { type_filters: { filters: { category: { option: 'map.waystone' }, rarity: { option: 'normal' } } }, map_filters: { filters: { map_tier: { min: t, max: t } } } } }, sort: { price: 'asc' } });

// api: the app's (priceLeague, priceSearch). store: what is saved. clock: { now() }. prices: the market object (rateOf).
// onProgress is called as each tier is asked, onDone once at the end.
export function createWaystoneLookup({ api, store, clock, prices, onProgress = () => {}, onDone = () => {} }) {
  const ws = {
    data: store.get('moneyWaystones', null), run: null, err: '', failAt: 0,
    toEx(p) { const re = prices.rateOf('exalted'), rc = p && prices.rateOf(p.currency); return p && p.amount > 0 && re && rc ? p.amount * re / rc : null; },
    ensure() {
      if (ws.run || !prices.rates) return;
      const now = clock.now();
      if (ws.data && now - ws.data.at < WS_TTL) return;
      if (now - ws.failAt < WS_RETRY) return;
      ws.load();
    },
    async load() {
      if (ws.run) return;
      ws.run = { t: WS_TIERS[0], n: 0 }; ws.err = ''; onProgress();
      const rows = [];
      try {
        const league = await api.priceLeague();
        for (const t of WS_TIERS) {
          ws.run.t = t; onProgress();
          const r = await api.priceSearch(tierQuery(t), league);
          ws.run.n++;
          if (!r || !r.ok) { ws.err = (r && r.error) || 'no answer'; if (r && r.limited) break; continue; }
          const ex = (r.listings || []).slice(0, 5).map((l) => ws.toEx(l.price)).filter((x) => x != null).sort((x, y) => x - y);
          if (ex.length) rows.push({ t, ex: ex[Math.floor(ex.length / 2)], n: r.total, icon: (r.listings.find((l) => l.icon) || {}).icon || '' });
        }
      } catch (e) { ws.err = String((e && e.message) || e); }
      if (rows.length) { ws.data = { at: clock.now(), rows }; store.set('moneyWaystones', ws.data); ws.err = ''; ws.failAt = 0; }
      else ws.failAt = clock.now();
      ws.run = null; onDone();
    },
  };
  return ws;
}
