// Flip finder: compares poe.ninja's average value with the rate in the item's most-traded pair.
// rows: the market rows; cur: each currency's price (id → Divine). Gives the biggest gaps first.
export function findFlips({ rows, cur }) {
  const liquid = rows.filter((r) => r.vol > 0 && r.v > 0);
  const vols = liquid.map((r) => r.vol).sort((a, b) => a - b), med = vols[Math.floor(vols.length / 2)] || 0;
  const out = [];
  for (const r of liquid) {
    if (r.vol < med || !r.mvc || !r.mvr || r.mvc === r.id) continue;
    const pv = cur.get(r.mvc); if (!pv) continue;
    // the rate's direction isn't documented — take the reading that lands closest to the average
    const a = r.mvr * pv, b = pv / r.mvr;
    const implied = Math.abs(Math.log(a / r.v)) < Math.abs(Math.log(b / r.v)) ? a : b;
    const gap = implied / r.v - 1;
    if (Math.abs(gap) >= 0.03 && Math.abs(gap) < 1) out.push({ ...r, implied, gap, pair: rows.find((x) => x.id === r.mvc)?.name || r.mvc });
  }
  return out.sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap)).slice(0, 15);
}
