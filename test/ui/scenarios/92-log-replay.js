// The look through the game log at start-up (Campaign.replay), with the route the app ships and made-up log lines (zones in odd orders, the
// lines people say, rewards, areas) from a fixed seed: what it ticks and suggests is saved, and a long log must not freeze the page.
// The most the main process ever hands over is 50,000 lines. A real log of 13,000 lines used to keep the page busy for about two seconds (the zone
// names were cleaned up again and again); the made-up 50,000 take about 60 ms now, and took about 540 ms before.
const GENERATE = `(() => {
  let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  return (n, s) => {
    seed = s * 7919 + 13; const zones = Campaign.flat.map((z) => z.name), out = []; let zone = '';
    for (let i = 0; i < n; i++) {
      const r = rnd();
      if (r < 0.3) { zone = pick(zones); out.push({ t: 'zone', d: { zone, time: '2026/12/01 10:' + String(i % 60).padStart(2, '0') + ':00' }, zone }); }
      else if (r < 0.5 && Campaign.areaIdx.length) { const h = pick(Campaign.areaIdx); out.push({ t: 'area', d: { id: h.area + (rnd() < 0.5 ? '' : '_x'), level: 5 }, zone }); }
      else if (r < 0.75 && Campaign.sayIdx.length) { const h = pick(Campaign.sayIdx); out.push({ t: 'say', d: { who: h.who, text: h.say + ' and more', time: '2026/12/01 10:00:' + String(i % 60).padStart(2, '0') }, zone: rnd() < 0.8 ? zone : pick(zones) }); }
      else if (r < 0.85 && Campaign.talkIdx.length) { const h = pick(Campaign.talkIdx); out.push({ t: 'say', d: { who: h.who, text: 'hello there', time: '2026/12/01 10:01:00' }, zone: rnd() < 0.6 ? zone : pick(zones) }); }
      else if (Campaign.recvIdx.length) { const h = pick(Campaign.recvIdx); out.push({ t: 'reward', d: { text: h.key, time: '2026/12/01 10:02:00' }, zone }); }
    }
    return out;
  };
})()`;
const REPLAY = (n, seed) => `(() => { const events = (${GENERATE})(${n}, ${seed}); const t0 = performance.now(); Campaign.replay(events); return { ms: performance.now() - t0, events: events.length }; })()`;
const IN_TURNS = (n, seed) => `(async () => { const events = (${GENERATE})(${n}, ${seed}); let last = performance.now(), worst = 0; const turn = () => { worst = Math.max(worst, performance.now() - last); return new Promise((r) => setTimeout(() => { last = performance.now(); r(); }, 0)); }; await Campaign.replayInTurns(events, turn); worst = Math.max(worst, performance.now() - last); return { worst, events: events.length }; })()`;
const LEFT = `({ cur: Campaign.cur, reach: Campaign.reach, points: Campaign.points, done: Object.keys(Campaign.done).sort(), auto: Object.keys(Campaign.auto).sort(), hint: Object.keys(Campaign.hint).sort(), visited: Object.keys(Campaign.visited).sort() })`;

module.exports = {
  name: 'log-replay',
  realData: true,
  async run(t) {
    for (const [n, seed] of [[300, 1], [1200, 2], [3000, 3]]) {
      await t.fresh();
      await t.eval(REPLAY(n, seed));
      await t.state(`replay-${n}-lines`, LEFT);
    }
    // the same look-through a slice at a time (what start-up does) leaves exactly the same behind, and no slice keeps the page busy for long
    for (const [n, seed] of [[300, 1], [1200, 2], [3000, 3]]) {
      await t.fresh();
      await t.eval(IN_TURNS(n, seed));
      await t.state(`replay-${n}-lines`, LEFT); // (the same snapshot as above)
    }
    await t.fresh();
    const turns = await t.eval(IN_TURNS(50000, 4));
    t.check(turns.events > 40000, `only ${turns.events} lines were made`);
    t.check(turns.worst < 100, `one slice of the look through ${turns.events} log lines kept the page busy for ${Math.round(turns.worst)} ms`);
    await t.fresh();
    const { ms, events } = await t.eval(REPLAY(50000, 4));
    t.check(events > 40000, `only ${events} lines were made`);
    t.check(ms < 300, `looking through ${events} log lines took ${Math.round(ms)} ms: the page is frozen that long at start-up`);
  },
};
