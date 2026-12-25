// The busiest functions of a .cpuprofile (from scripts/perf/startup.js --profile): the time in the function itself, and including what it calls.
//   node scripts/perf/profile-top.js <file.cpuprofile> [how many by self time] [how many including calls]
const fs = require('fs');
if (!process.argv[2]) { console.log('usage: node scripts/perf/profile-top.js <file.cpuprofile> [n] [m]'); process.exit(1); }
const p = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id);
const self = new Map(), incl = new Map();
const key = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split(/[\\/]/).slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`;
for (let i = 0; i < p.samples.length; i++) {
  const dt = p.timeDeltas[i] / 1000; let id = p.samples[i]; const seen = new Set(); let first = true;
  while (id) { const k = key(byId.get(id)); if (first) { self.set(k, (self.get(k) || 0) + dt); first = false; } if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } id = parent.get(id); }
}
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => v.toFixed(0).padStart(7) + ' ms  ' + k).join('\n');
console.log('— by self time —\n' + top(self, +process.argv[3] || 18));
console.log('— including what they call (without the idle and program) —\n' + top(new Map([...incl].filter(([k]) => !/^\((root|idle|program|garbage)/.test(k))), +process.argv[4] || 30));
