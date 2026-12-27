// Not a snapshot: when every step of the whole route is done and you stand in its last zone, the "✓ Everything here is done" line is gone (it
// said nothing the step lists do not, and took up room). In any other zone it still says it, and where to head next.
module.exports = {
  name: 'route-end',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 1 });
    const shown = (gi) => t.eval(`(() => { Campaign.go(${gi}, true); Campaign.drawNext(${gi}); const e = document.querySelector('#nextStep'); return { done: !!e.querySelector('.alldone'), text: e.textContent.trim() }; })()`);
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; })()`);
    const last = await t.eval('Campaign.flat.length - 1');

    const mid = await shown(1);
    t.check(mid.done && /Everything here is done/.test(mid.text) && /head to|Head to/i.test(mid.text), 'in the second zone, with everything done, the line should say so and where to head next: "' + mid.text + '"');
    const end = await shown(last);
    t.check(!end.done && end.text === '', 'at the end of the whole route the "everything is done" line should be gone: "' + end.text + '"');

    // compact mode there: nothing is left under the bar, and the window must still be told to shrink to it (it used to stay as tall as it was)
    const fit = await t.eval(`(() => {
      window.__calls.length = 0;
      Compact.set(true); Campaign.go(${last}, true); Campaign.drawNext(${last});
      for (const e of document.querySelector('#tab-campaign').children) e.style.display = 'none'; // the real route end has nothing else on the card (this fake data still has a few things)
      Compact.fit();
      const heights = window.__calls.filter((c) => c[0] === 'fitCompact').map((c) => c[1]);
      return { heights, bar: document.querySelector('#bar').offsetHeight, body: document.querySelector('#tab-campaign').offsetHeight };
    })()`);
    t.check(fit.heights.length > 0 && fit.heights[fit.heights.length - 1] < fit.bar + 40, 'in compact mode at the end of the route the window should shrink to the bar: ' + JSON.stringify(fit));
  },
};
