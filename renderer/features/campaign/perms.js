// The permanent buffs the route hands out (passive points, Spirit, resistances…), worked out from the route data. Nothing here changes anything.

export function isPower(t) { return (t.rewards || []).length > 0; }

export function zonePower(z) {
  const kinds = new Set(); z.tasks.forEach((t) => (t.rewards || []).forEach((r) => kinds.add(r.kind)));
  return kinds.has('perm') ? 'perm' : kinds.size ? 'loot' : '';
}

// permanent-buff rewards of a step, without the "(alt)" alternatives and without "link" ones (a pointer to the step that really gives the buff, there only so the zone is marked)
export function mainPerms(t) { return (t.rewards || []).filter((r) => r.kind === 'perm' && !r.link && !/\(alt\)/.test(r.text)); }

// the same, with progress: rewards may carry done:true; a chip is 'done' when all of it is obtained, 'part' when some is ("+10/20% Cold Res")
export function permChips(rewards) {
  const sums = new Map(), other = new Map();
  for (const r of rewards) {
    const m = r.text.match(/^\+(\d+)(%?) (.+?)(?: \(.*\))?$/);
    if (m) { const k = m[2] + '|' + m[3], e = sums.get(k) || { v: 0, got: 0 }; e.v += +m[1]; if (r.done) e.got += +m[1]; sums.set(k, e); }
    else { const e = other.get(r.text) || { n: 0, got: 0 }; e.n++; if (r.done) e.got++; other.set(r.text, e); }
  }
  const rank = (k) => (/Skill Points/.test(k) ? 0 : /Spirit/.test(k) ? 1 : /Life/.test(k) ? 2 : 3);
  const state = (got, all) => (!got ? '' : got === all ? 'done' : 'part');
  return [...sums].sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, e]) => {
    const [pct, label] = k.split('|'), s = state(e.got, e.v);
    return { text: s === 'part' ? `+${e.got}/${e.v}${pct} ${label}` : `+${e.v}${pct} ${label}`, state: s };
  }).concat([...other].map(([text, e]) => ({ text, state: state(e.got, e.n) })));
}

// "+10% Cold Res" style rewards are added up ("+20% Cold Res"); anything else is listed as it is
export function sumPerms(rewards) { return permChips(rewards).map((c) => c.text); }

// every step that gives a permanent buff, in route order
export function permList(flat) {
  const out = [];
  flat.forEach((z, gi) => z.tasks.forEach((t) => {
    const main = mainPerms(t);
    if (main.length) out.push({ gi, z, t, main, alt: (t.rewards || []).filter((r) => r.kind === 'perm' && /\(alt\)/.test(r.text)) });
  }));
  return out;
}
