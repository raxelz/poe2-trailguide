// A step of a campaign zone can be for an area of its own that the route has no zone for (Blighted Crypt, off The Hallowed Tombs). Going in must not
// take the card of that step away: it is still what there is to do.
module.exports = {
  name: 'campaign-side-area',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; delete Campaign.done['act5-tombs-blighted-crypt']; Compact.set(true); })()`);
    const live = (zone, n) => t.emit('zone', { zone, time: '2026/12/27 15:' + String(10 + n) + ':00' });
    const card = () => t.eval(`({ cur: Campaign.flat[Campaign.cur].name, next: document.querySelector('#nextStep').innerText.replace(/\s+/g, ' ').trim(), title: document.querySelector('#nowTitle').innerText.replace(/\s+/g, ' ').trim() })`);
    await live('The Hallowed Tombs', 1);
    const a = await card();
    t.check(/Blighted Crypt/.test(a.next), 'in The Hallowed Tombs the card should offer the Blighted Crypt: ' + JSON.stringify(a));
    // compact card of an optional step: Optional, the reward and Worth it share a line, and Snooze looks like Mark ✓ (same size, same type)
    const lay = await t.eval("(() => { const q = (x) => document.querySelector('#nextStep ' + x); const r = (e) => e.getBoundingClientRect(); const m = q('.nxact .mdonebtn'), z = q('.nxact .snz'), tag = q('.rw .opttag'), rw = q('.rw'), w = q('.worth'); return { tagTop: Math.round(r(tag).top), rwTop: Math.round(r(rw).top), worthTop: Math.round(r(w).top), markW: Math.round(r(m).width), snoozeW: Math.round(r(z).width), markH: Math.round(r(m).height), snoozeH: Math.round(r(z).height), markFont: getComputedStyle(m).fontSize, snoozeFont: getComputedStyle(z).fontSize, markBorder: getComputedStyle(m).borderColor, snoozeBorder: getComputedStyle(z).borderColor, why: !!q('.worth').textContent.replace('Worth it', '').trim() }; })()");
    t.check(Math.abs(lay.rwTop - lay.worthTop) < 6, 'the reward and Worth it should share a line: ' + JSON.stringify(lay));
    t.check(Math.abs(lay.markW - lay.snoozeW) <= 1 && lay.markH === lay.snoozeH && lay.markFont === lay.snoozeFont && lay.markBorder === lay.snoozeBorder, 'Snooze should look like Mark: ' + JSON.stringify(lay));
    t.check(!lay.why, 'the Blighted Crypt step should not repeat itself in a description: ' + JSON.stringify(lay));
    await live('Blighted Crypt', 2);
    const b = await card();
    t.check(/Blighted Crypt/.test(b.next), 'inside the Blighted Crypt the card of its step should stay: ' + JSON.stringify(b));
    // what Elwynian says on the way out of the crypt is the game's only sign that the skull was used: the step is suggested (it is not proof)
    await t.emit('say', { who: 'Elwynian', text: "Let's not tell Cedrus about this little excursion, yeah?", time: '2026/12/27 15:30:00' });
    t.check(await t.eval("!!Campaign.hint['act5-tombs-blighted-crypt'] || !!Campaign.done['act5-tombs-blighted-crypt']"), 'Elwynian leaving the Blighted Crypt should suggest the step');
    await live('The Hallowed Tombs', 3);
    t.check(/Blighted Crypt/.test((await card()).next), 'back in The Hallowed Tombs the step should still be offered');
    await t.eval("Campaign.done['act5-tombs-blighted-crypt'] = true; Campaign.render()");
    await t.eval("for (const id of ['act5-estates-kill-armando', 'act5-estates-den-of-pleasure']) delete Campaign.done[id]; Campaign.render()");
    await live('Fallen Estates', 4);
    await live('Den of Pleasure', 5);
    const c = await card();
    t.check(await t.eval("!!Campaign.done['act5-estates-den-of-pleasure']"), 'entering the Den of Pleasure should tick "Find and enter"');
    t.check(/Armando/.test(c.next) && c.cur === 'Fallen Estates', 'inside the Den of Pleasure the card of Armando should be there: ' + JSON.stringify(c));
    // the Den of Pleasure can also be reached from the Undercroft: straight from the EndGame, without having been in the Fallen Estates this time
    await t.eval("Campaign.cur = Campaign.campaignEnd() + 1; for (const id of ['act5-estates-kill-armando', 'act5-estates-den-of-pleasure']) delete Campaign.done[id]; Campaign.render()");
    await live('Den of Pleasure', 6);
    const d = await card();
    t.check(/Armando/.test(d.next), 'entering the Den of Pleasure from elsewhere should offer Armando: ' + JSON.stringify(d));
  },
};
