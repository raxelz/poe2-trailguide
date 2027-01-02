// The Conquerors' battles of the endgame (the Karui's offence and defence, the siege of a castle…) are runs like a map: a card, a clock, deaths, a line in the history. They have no tier.
// The areas are the ones the game log really wrote; the same names without Endgame (level 51 and so on) are the campaign's story zones and stay what they were.
module.exports = {
  name: 'conquerors-battle',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Warrior', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; })()`);
    t.check(await t.eval('Campaign.campaignDone()'), 'the campaign should count as finished for this test');
    const run = () => t.eval(`MapRun.run ? JSON.stringify({ id: MapRun.run.id, level: MapRun.run.level, since: !!MapRun.run.since, deaths: MapRun.run.deaths }) : '{}'`).then(JSON.parse);
    await t.eval('(() => { window.__tt = Date.now(); Date.now = () => window.__tt; })()');
    const adv = (ms) => t.eval('window.__tt += ' + ms);
    const card = () => t.eval(`!!document.querySelector('#nextStep .nx.mapnow')`);

    // the siege of a castle
    await t.emit('area', { level: 80, id: 'Conquerors_Castle_Maraketh', seed: '956561463', time: '2026/12/31 22:48:44' });
    await t.emit('zone', { zone: 'Lazarin Castle', time: '2026/12/31 22:48:45' });
    await adv(90000);
    await t.wait(1300);
    let r = await run();
    t.check(r.id === 'Conquerors_Castle_Maraketh' && r.since && r.level === 0, 'the siege is a run with a clock, and no tier: ' + JSON.stringify(r));
    t.check(!!(await t.eval('Campaign.mapNow()')) && (await card()), 'its card is where the route steps were');
    t.check(await t.eval(`document.querySelector('#nextStep .nx.mapnow .mname').textContent.includes('Lazarin Castle')`), 'with the castle\'s name');
    await t.emit('named', { name: 'Tester', time: '2026/12/31 22:50:00' });
    t.check((await run()).deaths === 1, 'and a death counts');
    await t.snapshot('castle', '#nextStep');

    // the hideout: the clock waits; back into the same battle (same seed) it goes on
    await t.emit('area', { level: 65, id: 'HideoutFarmlands', seed: '1', time: '2026/12/31 22:57:20' });
    t.check(!(await run()).since, 'in the hideout the clock waits');
    await t.emit('area', { level: 80, id: 'Conquerors_Castle_Maraketh', seed: '956561463', time: '2026/12/31 22:58:00' });
    t.check((await run()).since && (await run()).id === 'Conquerors_Castle_Maraketh', 'back in the same battle it goes on');

    // a battle of the endgame area and another one after it
    await t.emit('area', { level: 80, id: 'Conquerors_Karui_Offence_Endgame', seed: '3570706184', time: '2026/12/31 23:10:00' });
    await t.emit('zone', { zone: 'Morukoa Fortress', time: '2026/12/31 23:10:01' });
    await t.wait(300);
    t.check((await run()).id === 'Conquerors_Karui_Offence_Endgame' && (await run()).since, 'the Karui\'s offence is a run');
    const h = await t.eval(`JSON.stringify(MapRun.hist.map((x) => ({ id: x.id, level: x.level })))`).then(JSON.parse);
    t.check(h.some((x) => x.id === 'Conquerors_Castle_Maraketh' && x.level === 0), 'the siege went into the history, with no tier: ' + JSON.stringify(h));

    // the campaign's own story zone with the same name is not a run
    await t.emit('area', { level: 65, id: 'HideoutFarmlands', seed: '1', time: '2026/12/31 23:20:00' });
    await t.emit('area', { level: 51, id: 'Conquerors_Karui_Offence', seed: '9', time: '2026/12/31 23:21:00' });
    await t.wait(300);
    t.check(!(await run()).since, 'a story zone is not a run');
  },
};
