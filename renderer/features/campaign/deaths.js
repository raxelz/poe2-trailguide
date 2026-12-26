// Campaign tab, deaths: how often you died in each campaign area, shown by act. Each character has its own count, kept with its
// campaign progress, and only deaths the app sees while it is running are in it.
// These methods are mixed onto the Campaign object, like the files next to this one: `this` is the Campaign.
import { $, esc } from '../../lib/dom.js';

// the act an area belongs to (G1_4 is in Act I), or 0 for anything outside the campaign: maps, trials, hideouts
const actOfArea = (id) => Number(/^G([1-6])_/.exec(String(id || ''))?.[1] || 0);

// deaths: { areaId: { n, name } } -> [{ act, total, zones: [{ name, n }] }], acts in order, the deadliest zone first
export function deathSummary(deaths) {
  const acts = new Map();
  for (const [id, d] of Object.entries(deaths)) {
    const act = actOfArea(id);
    if (!act) continue;
    const a = acts.get(act) || acts.set(act, { act, total: 0, zones: [] }).get(act);
    a.total += d.n;
    a.zones.push({ name: d.name || id, n: d.n });
  }
  for (const a of acts.values()) a.zones.sort((x, y) => y.n - x.n || x.name.localeCompare(y.name));
  return [...acts.values()].sort((x, y) => x.act - y.act);
}

export function createDeaths() {
  return {
    // `area` is where the log last put you: { id, name }
    countDeath(area) {
      if (!actOfArea(area?.id)) return;
      const was = this.deaths[area.id];
      this.deaths[area.id] = { n: (was?.n || 0) + 1, name: area.name || was?.name || '' };
      this.save();
      this.drawDeaths();
    },
    drawDeaths() {
      const acts = deathSummary(this.deaths), total = acts.reduce((sum, a) => sum + a.total, 0);
      $('#deathBox').classList.toggle('hidden', !total);
      $('#deathN').textContent = total ? String(total) : '';
      const zone = (z) => `<li><span>${esc(z.name)}</span><b>${z.n}</b></li>`;
      $('#deathList').innerHTML = acts.map((a) => `<h5><span>${esc(this.acts[a.act - 1]?.label || 'Act ' + a.act)}</span><b>${a.total}</b></h5><ul>${a.zones.map(zone).join('')}</ul>`).join('');
    },
  };
}
