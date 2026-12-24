// the numbers and choices the code works out, kept as JSON: the XP penalty, how the route follows the zones you enter, price formatting
const ZONES_SEQUENCES = {
  // the route has 8 stops ahead to look for the next zone; further away it counts as a jump
  forward: ['Riverbank', 'Clearfell Encampment', 'Clearfell', 'The Grelwood', 'The Red Vale', 'Grim Tangle', 'Cemetery of the Eternals'],
  backAndForth: ['Riverbank', 'Clearfell Encampment', 'Clearfell', 'The Grelwood', 'Clearfell', 'Clearfell Encampment', 'Clearfell', 'The Grelwood', 'The Red Vale'],
  // '#8' is the zone of the 9th stop of the route, whatever its name is
  jumpToStop8: ['#0', '#8'],
  jumpToStop9: ['#0', '#9'],
  jumpToStop20: ['#0', '#20'],
  unknownAndRepeat: ['Riverbank', 'Nowhere In Particular', 'Riverbank', 'Riverbank', 'Clearfell Encampment', 'Hideout', 'Clearfell Encampment'],
};

module.exports = {
  name: 'logic',
  async run(t) {
    await t.state('xp-penalty-grid', `(() => { const g = {}; for (let L = 1; L <= 70; L += 3) { g[L] = {}; for (let A = Math.max(1, L - 14); A <= L + 14; A += 2) g[L][A] = +Xp.mult(L, A).toFixed(4); } return g; })()`);
    await t.state('xp-penalty-colours', `[1, 0.9999, 0.8, 0.7, 0.69, 0.3, 0.01].map((m) => [m, Xp.color(m)])`);
    await t.state('xp-safe-zone', `Array.from({ length: 70 }, (_, i) => Xp.safe(i + 1))`);

    for (const [name, seq] of Object.entries(ZONES_SEQUENCES)) {
      await t.fresh();
      await t.click('#tabs [data-tab="campaign"]');
      await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 1 });
      await t.wait(200);
      const trail = [];
      let n = 0;
      for (const step of seq) {
        const zone = step[0] === '#' ? await t.eval(`Campaign.flat[${+step.slice(1)}].name`) : step;
        await t.emit('zone', { zone, time: `2026/12/24 12:00:${String(++n).padStart(2, '0')}` });
        trail.push(await t.eval(`({ entered: ${JSON.stringify(zone)}, stop: Campaign.cur, real: Campaign.real, sel: Campaign.sel, view: Campaign.view, name: Campaign.flat[Campaign.cur] && Campaign.flat[Campaign.cur].name })`));
      }
      await t.state('route-follows-' + name, JSON.stringify(trail));
    }

    await t.state('price-format', `[0, 0.0004, 0.012, 0.5, 1, 1.5, 12.345, 99.99, 100, 1234.5, 98765, 1234567].map((v) => [v, Prices.fmt(v)])`);
    const nasty = '<a href="x">&' + String.fromCharCode(39) + '</a>';
    await t.state('escape-and-initials', `({ esc: esc(${JSON.stringify(nasty)}), ini: ["Orb of Alchemy", "The Mirror", "divine", "", null].map(initials), pretty: ["UncutGems", "Currency", "LineageSupportGems"].map(pretty) })`);
  },
};
