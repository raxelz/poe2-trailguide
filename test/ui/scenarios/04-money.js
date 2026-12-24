// the Money tab: the start page and its highlight, each way as one page, the steps, the quiz, the words
module.exports = {
  name: 'money',
  async run(t) {
    await t.click('#tabs [data-tab="money"]');
    await t.wait(800);
    await t.snapshot('start', '#tab-money');
    const ids = await t.eval('Money.data.plays.map((p) => p.id)');
    for (const id of ids) {
      await t.eval(`Money.peek(${JSON.stringify(id)}); 1`);
      await t.snapshot('highlight-' + id, '#moHero');
    }
    for (const id of ids) {
      await t.eval(`Money.nav(${JSON.stringify(id)}); 1`);
      await t.wait(100);
      await t.snapshot('way-' + id, '#moBody');
    }
    await t.eval(`Money.nav('essences'); 1`);
    await t.click('#moBody [data-tick]');
    await t.click('#moBody [data-quiz]');
    await t.snapshot('way-essences-step-ticked-quiz-open', '#moBody');
    await t.eval(`Money.nav('terms'); 1`);
    await t.snapshot('words', '#moBody');
    await t.eval(`Money.nav('home'); 1`);
    await t.click('#tabs [data-tab="money"]');
    await t.snapshot('start-again', '#moBody');
    // the Money tab pressed while it is already open goes back to the start page; coming back from another tab leaves you where you were
    await t.eval(`Money.nav('essences'); 1`);
    await t.click('#tabs [data-tab="money"]');
    await t.state('tab-again-goes-home', 'Money.view');
    await t.eval(`Money.nav('essences'); 1`);
    await t.click('#tabs [data-tab="settings"]');
    await t.click('#tabs [data-tab="money"]');
    await t.state('tab-back-from-another-stays', 'Money.view');
  },
};
