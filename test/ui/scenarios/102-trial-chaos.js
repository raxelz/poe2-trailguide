// The Trial of Chaos, as the game log writes it (area G3_10, then the scene "The Trial of Chaos", then the Trialmaster's lines): a card while you are inside, a run on the
// map card with its clock and deaths, a win marked by his line about the Altar, and the card gone when the log puts you in the Airlock (G3_10_Airlock).
module.exports = {
  name: 'trial-chaos',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Warrior', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; })()`);
    t.check(await t.eval('Campaign.campaignDone()'), 'the campaign should count as finished for this test');
    const card = () => t.eval(`(() => { const c = document.querySelector('#trialCard'); return c.classList.contains('hidden') ? '' : c.textContent; })()`);
    // There is no network in the tests, so a picture that is drawn is taken away again a moment later (lib/icons.js). What is looked at is what was drawn, noted as it appears
    await t.eval(`(() => { window.__mk = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; for (const i of (n.matches('img.mk') ? [n] : n.querySelectorAll('img.mk'))) window.__mk.push({ src: decodeURIComponent(i.src), where: m.target.closest('#nextStep') ? 'card' : m.target.closest('#tmMaps') ? 'list' : '' }); } }).observe(document.body, { childList: true, subtree: true }); })()`);
    const drawn = (where) => t.eval(`window.__mk.some((m) => m.where === ${JSON.stringify(where)} && /UltimatumTrialItem/.test(m.src))`);
    const say = (text, n) => t.emit('say', { who: 'The Trialmaster', text, time: '2026/12/25 01:' + String(5 + n).padStart(2, '0') + ':00' });

    await t.emit('area', { level: 76, id: 'G3_10', seed: '2096409677', time: '2026/12/25 01:04:45' });
    await t.emit('zone', { zone: 'The Trial of Chaos', time: '2026/12/25 01:04:46' });
    t.check(/Trial of Chaos/.test(await card()) && /Trial ongoing/.test(await card()), 'inside the trial the card says so: ' + await card());
    t.check(/map card/.test(await card()), 'in the endgame the card points to the map card for the clock');
    t.check(await t.eval(`MapRun.run && MapRun.run.id === 'G3_10' && MapRun.run.level === 0 && MapRun.run.name === 'The Trial of Chaos' && !!MapRun.run.since`), 'the trial is a run in the Mapping tab, named by its scene, with no tier');
    t.check(await t.eval(`!!document.querySelector('#nextStep .nx.mapnow') && !document.querySelector('#nextStep .tierfix')`), 'the run has its card, without a waystone tier');
    t.check(await drawn('card'), 'the card of the run has the Inscribed Ultimatum before its name');
    await t.snapshot('ongoing', '#trialCard');

    await say('Halfway? Impressive.', 1);
    t.check(/Halfway/.test(await card()), 'halfway: ' + await card());
    await say('Your final trial begins!', 2);
    t.check(/Final trial/.test(await card()), 'the final trial: ' + await card());
    await say('Your vanity will be your downfall...', 3);
    t.check(/Final trial/.test(await card()) && !(await t.eval('MapRun.run.done')), 'a taunt does not end the run');

    await say("Your merits are not without reward; approach the Altar and receive Chaos' blessing.", 4);
    t.check(/Blessing received/.test(await card()), 'the win: ' + await card());
    t.check(await t.eval(`MapRun.run.done === true && MapRun.run.result === 'win'`), 'the win marks the run a success and stops the clock');
    await t.emit('passive', { id: 'AscendancyWarrior1Style1Choice2Small2', off: false, time: '2026/12/25 01:30:00' });
    await t.emit('passive', { id: 'AscendancyWarrior1Style3Choice2Notable3', off: false, time: '2026/12/25 01:30:02' });
    t.check(/2<\/b> Ascendancy passives taken|2 Ascendancy passives taken/.test(await t.eval(`document.querySelector('#trialCard').innerHTML + document.querySelector('#trialCard').textContent`)), 'the passives taken after the win are counted');
    await t.snapshot('won', '#trialCard');

    await t.emit('area', { level: 38, id: 'G3_10_Airlock', seed: '1', time: '2026/12/25 01:31:00' });
    t.check((await card()) === '', 'in the Airlock the card is gone');

    // in Act 3, at level 38, it is only a step of the route: no run, no map card
    const runs = await t.eval('MapRun.hist.length + (MapRun.run ? 1 : 0)');
    await t.emit('area', { level: 38, id: 'G3_10', seed: '3', time: '2026/12/25 01:40:00' });
    t.check(/Trial ongoing/.test(await card()) && !/map card/.test(await card()), 'the Act 3 trial gets the card, but not the endgame hint: ' + await card());
    t.check((await t.eval('MapRun.hist.length + (MapRun.run ? 1 : 0)')) === runs && (await t.eval(`MapRun.run.id !== 'G3_10' || MapRun.run.done`)), 'the Act 3 trial is not a run of the Mapping tab');

    // the Mapping tab lists the run with the Inscribed Ultimatum before its name
    await t.click('#tabs [data-tab="mapping"]');
    t.check(await drawn('list'), 'the Mapping tab shows the trial with the Inscribed Ultimatum');
  },
};
