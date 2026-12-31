// Compact mode pressed on the Market tab is the Market's own compact form (the rates, the search box and the first three results of the list); pressed on another tab it is the
// campaign's, as before. Leaving it puts the Market page you were on back. In a map, the Market's form has a button that goes to the campaign's, which has the map's card.
module.exports = {
  name: 'compact-market',
  realData: true,
  async run(t) {
    const body = () => t.eval('document.body.className');
    const shown = (sel) => t.eval(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => e.offsetParent !== null).length`);
    await t.click('#tabs [data-tab="prices"]');
    await t.wait(1500);
    await t.click('#pview [data-v="heat"]');
    await t.wait(400);
    await t.eval('Compact.set(true)');
    await t.wait(500);
    t.check(/compact-market/.test(await body()) && /\bcompact\b/.test(await body()), 'on the Market tab compact is the Market\'s form: ' + await body());
    t.check(await t.eval(`document.querySelector('#pview button.on').dataset.v === 'list'`), 'it shows the list, whatever page you were on');
    t.check((await shown('#tab-prices')) === 1 && (await shown('#tab-campaign')) === 0, 'the Market is there and the campaign is not');
    t.check((await shown('#prates')) === 1 && (await shown('#psearch')) === 1, 'the rates and the search box are there');
    t.check((await shown('#pmovers, #ptools, #pnav, .pchint, #ptable thead')) === 0, 'the bands, the pickers, the page buttons and the table head are not');
    // three results are in view and the rest of the list is under the wheel: the list scrolls in its own box, the window does not grow
    const box = JSON.parse(await t.eval(`(() => { const e = document.querySelector('#ptable'), r = e.querySelector('tbody tr'); const h = e.clientHeight, rh = r.getBoundingClientRect().height; const before = e.scrollTop; e.scrollTop = rh * 5; const moved = e.scrollTop > before; e.scrollTop = 0; return JSON.stringify({ h, rh, rows: e.querySelectorAll('tbody tr').length, more: e.scrollHeight > h, moved, y: getComputedStyle(e).overflowY }); })()`));
    t.check(box.y === 'auto' && box.more && box.moved, 'the list scrolls: ' + JSON.stringify(box));
    t.check(box.h >= box.rh * 3 - 2 && box.h < box.rh * 3.5, 'three results in view: ' + box.h + ' for rows of ' + box.rh);
    t.check((await shown('#cmMap')) === 0, 'no map button while you are not in a map');
    await t.snapshot('compact', '#tab-prices');

    // going into a map: a button turns up that goes to the campaign's compact form, which has the map's card
    await t.emit('level', { name: 'Tester', cls: 'Warrior', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; })()`);
    await t.emit('area', { level: 71, id: 'MapAlpha', seed: '7', time: '2026/12/25 01:04:45' });
    await t.emit('zone', { zone: 'Alpha', time: '2026/12/25 01:04:46' });
    await t.wait(400);
    t.check((await shown('#cmMap')) === 1, 'in a map the button is there');
    await t.snapshot('compact-in-a-map', '#tab-prices');
    await t.emit('area', { level: 20, id: 'HideoutFelled', seed: '1', time: '2026/12/25 01:20:00' });
    await t.wait(300);
    t.check((await shown('#cmMap')) === 0, 'back in the hideout the button goes');
    await t.emit('area', { level: 71, id: 'MapBeta', seed: '8', time: '2026/12/25 01:30:00' });
    await t.wait(300);
    await t.click('#cmMap');
    await t.wait(500);
    t.check(/\bcompact\b/.test(await body()) && !/compact-market/.test(await body()), 'pressing it goes to the campaign\'s compact form: ' + await body());
    t.check((await shown('#tab-campaign')) === 1 && (await shown('#tab-prices')) === 0 && (await shown('#nextStep .nx.mapnow')) === 1, 'with the map\'s card');

    await t.eval('Compact.set(false)');
    await t.wait(500);
    t.check(!/compact/.test(await body()), 'leaving compact takes the classes off: ' + await body());
    t.check(await t.eval(`document.querySelector('#pview button.on').dataset.v === 'heat'`), 'and the heatmap you were on is back');

    await t.click('#tabs [data-tab="campaign"]');
    await t.eval('Compact.set(true)');
    await t.wait(300);
    t.check(/\bcompact\b/.test(await body()) && !/compact-market/.test(await body()), 'on another tab it is the campaign\'s form as before: ' + await body());
    t.check((await shown('#tab-campaign')) === 1 && (await shown('#tab-prices')) === 0, 'the campaign is there and the Market is not');
    await t.eval('Compact.set(false)');
  },
};
