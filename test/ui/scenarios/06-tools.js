// the Tools: the regex builder (vendor and relics), the speedrun timer, the settings page
module.exports = {
  name: 'tools',
  async run(t) {
    await t.click('#tabs [data-tab="regex"]');
    await t.click('#rxVendor .chip.preset');
    await t.wait(150);
    await t.snapshot('regex-act-preset', '#tab-regex');
    await t.eval(`document.querySelectorAll('#rxVendor .chip:not(.preset)').forEach((c, i) => { if (i < 4) c.click(); }); 1`);
    await t.snapshot('regex-with-chips', '#tab-regex');
    await t.click('#rxClear');
    await t.click('#rxMode [data-m="relic"]');
    await t.snapshot('regex-relics', '#tab-regex');

    await t.click('#tabs [data-tab="timer"]');
    await t.click('#tStart');
    await t.snapshot('timer-running', '#tab-timer');
    await t.emit('timer', 'split');
    await t.emit('timer', 'pause');
    await t.snapshot('timer-split-and-paused', '#tab-timer');
    await t.emit('timer', 'reset');
    await t.snapshot('timer-reset', '#tab-timer');

    await t.click('#tabs [data-tab="settings"]');
    await t.snapshot('settings', '#tab-settings');
  },
};
