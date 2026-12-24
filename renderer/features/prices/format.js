// How prices are written: a number for a price, a percentage, and the colour of a tile on the heat map.
// A price is kept in Divine and converted when it is shown (see rates.js).
export function fmt(v) { if (v == null || !isFinite(v)) return '—'; if (v >= 100) return Math.round(v).toLocaleString(); if (v >= 1) return v.toFixed(2).replace(/\.?0+$/, ''); if (v >= 0.01) return v.toFixed(3).replace(/\.?0+$/, ''); return v.toPrecision(2); }
export function pct(x) { const a = Math.abs(Math.round(x)); return (x > 0 ? '+' : x < 0 ? '−' : '') + (a >= 1000 ? (a / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : a) + '%'; }
export function heatColor(ch) {
  if (ch == null) return 'rgba(80,72,60,.6)';
  const t = Math.min(1, Math.abs(ch) / 40);
  return ch >= 0 ? `rgba(${Math.round(40 + 20 * t)},${Math.round(70 + 110 * t)},${Math.round(45 + 20 * t)},.92)` : `rgba(${Math.round(70 + 140 * t)},${Math.round(50 + 10 * t)},${Math.round(45)},.92)`;
}
