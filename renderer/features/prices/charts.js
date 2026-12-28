import { esc } from '../../lib/dom.js';

// The little pictures drawn in a price row. They return SVG text and touch nothing else.

// Turning a date into "5 Jan" is slow (toLocaleDateString builds a formatter every call), and a page of rows asks for the same few days thousands of times: one formatter, and each day worked out once.
const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }), dayNames = new Map();
function dayName(ms) {
  const k = Math.floor(ms / 6e4); // (the same minute gives the same name)
  let n = dayNames.get(k); if (n === undefined) { if (dayNames.size > 200) dayNames.clear(); n = dayFmt.format(ms); dayNames.set(k, n); }
  return n;
}

export function spark(data) {
  const d = data.filter((x) => x != null); if (d.length < 2) return '';
  const mn = Math.min(...d), mx = Math.max(...d), w = 54, h = 14, k = mx - mn || 1;
  const pts = d.map((y, i) => `${((i / (d.length - 1)) * w).toFixed(1)},${(h - ((y - mn) / k) * h).toFixed(1)}`).join(' ');
  const up = d[d.length - 1] >= d[0];
  return `<svg class="spark" width="${w}" height="${h}"><title>Last 7 days. Click the row for the full chart.</title><polyline points="${pts}" fill="none" stroke="${up ? '#6cbf6a' : '#d2553f'}" stroke-width="1.4"/></svg>`;
}

// a small real chart in the row: the last 7 days as prices (poe.ninja gives them as % change from the first day, so the prices are worked out from today's price), the start level dashed, the days in the tooltip
// ctx: { val(price) → the price in the shown unit, uname: its name, fmt(number) → text, now() → the time }
export function rowChart(r, ctx) {
  const d = r.spark || [], pts = []; let lastPct = null;
  d.forEach((p, i) => { if (p != null && isFinite(p)) { pts.push({ i, p }); lastPct = p; } });
  if (pts.length < 2 || !(r.v > 0) || 1 + lastPct / 100 <= 0) return '';
  const base = ctx.val(r.v) / (1 + lastPct / 100), n = d.length, W = 112, H = 52, px = 4, py = 5, up = lastPct >= pts[0].p;
  const vals = pts.map((q) => base * (1 + q.p / 100)), mn = Math.min(...vals, base), mx = Math.max(...vals, base), k = mx - mn || 1;
  const X = (i) => px + (i / Math.max(1, n - 1)) * (W - px * 2), Y = (v) => py + (1 - (v - mn) / k) * (H - 12 - py * 2);
  const line = pts.map((q, j) => X(q.i).toFixed(1) + ',' + Y(vals[j]).toFixed(1)).join(' '), col = up ? '#6cbf6a' : '#d2553f', by = Y(base).toFixed(1);
  const bot = H - 12 - py, area = 'M' + X(pts[0].i).toFixed(1) + ',' + bot + ' L' + line.replace(/ /g, ' L') + ' L' + X(pts[pts.length - 1].i).toFixed(1) + ',' + bot + ' Z', d0 = dayName(ctx.now() - (n - 1) * 864e5);
  const day = (q) => dayName(ctx.now() - (n - 1 - q.i) * 864e5);
  const tip = 'Last ' + (ctx.label || '7 days') + ' (in ' + (ctx.uname || 'the unit') + '):\n' + pts.map((q, j) => day(q) + '   ' + ctx.fmt(vals[j])).join('\n') + '\nClick the row for the full chart.';
  const last = pts[pts.length - 1];
  return '<svg class="rowchart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><title>' + esc(tip) + '</title><line x1="' + px + '" x2="' + (W - px) + '" y1="' + by + '" y2="' + by + '" class="rb"/><path d="' + area + '" fill="' + col + '" opacity=".16"/><polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-linejoin="round"/>' + pts.map((q, j) => '<circle cx="' + X(q.i).toFixed(1) + '" cy="' + Y(vals[j]).toFixed(1) + '" r="1.6" fill="' + col + '"/>').join('') + '<circle cx="' + X(last.i).toFixed(1) + '" cy="' + Y(vals[vals.length - 1]).toFixed(1) + '" r="3" fill="' + col + '"/>' + '<text x="' + px + '" y="' + (H - 2) + '" class="rd">' + d0 + '</text><text x="' + (W - px) + '" y="' + (H - 2) + '" class="rd" text-anchor="end">Today</text></svg>';
}
