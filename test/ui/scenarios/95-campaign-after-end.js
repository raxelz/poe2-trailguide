// A character that has finished the campaign goes back to do an act again (Aggorat, in Act 3, for its passive points). The tracker follows it there
// (it used to stay in the EndGame), keeps following it in that act's town, and goes back to the EndGame at the next hideout or map.
// The old towns, visited from the EndGame, are still only visits.
module.exports = {
  name: 'campaign-after-end',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; })()`);
    t.check(await t.eval('Campaign.campaignDone()'), 'the campaign should count as finished for this test');
    const where = () => t.eval(`Campaign.flat[Campaign.cur].name + (Campaign.cur > Campaign.campaignEnd() ? ' (EndGame)' : '')`);
    const live = (zone, n) => t.emit('zone', { zone, time: '2026/12/27 14:' + String(20 + n) + ':00' });
    await live('Ziggurat Encampment', 1);
    t.check(/EndGame/.test(await where()), 'a visit to an old town from the EndGame should leave the tracker in the EndGame: ' + await where());
    await live('Aggorat', 2);
    t.check(await where() === 'Aggorat', 'a campaign zone after the campaign should be followed: ' + await where());
    await live('Ziggurat Encampment', 3);
    t.check(/Ziggurat Encampment/.test(await where()) && !/EndGame/.test(await where()), 'the town of that act, while doing the act, should be followed too: ' + await where());
    await live('Hideout', 4);
    t.check(/EndGame/.test(await where()), 'the hideout should take the tracker back to the EndGame: ' + await where());
    const pulse = () => t.eval(`!!document.querySelector('#map .pulse')`);
    t.check(!(await pulse()), 'in the hideout the map should not pulse on the first EndGame stop, as if you were there');
    await live('Rustbowl', 5);
    t.check(!(await pulse()), 'in a map the map should not pulse on the first EndGame stop either');
    await live(await t.eval('Campaign.flat[Campaign.cur].name'), 6);
    t.check(await pulse(), 'in the zone of that stop it should pulse');
  },
};
