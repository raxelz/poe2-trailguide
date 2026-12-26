// The first-run tour: it shows on a fresh install, goes step by step, and stays away once it is done.
const shown = `!document.querySelector('#tour').classList.contains('hidden')`;

module.exports = {
  name: 'tour',
  tour: true,
  async run(t) {
    await t.fresh();
    t.check(await t.eval(`${shown}`), 'the tour shows on a first start');
    await t.snapshot('first', '#tour');
    for (let i = 0; i < 5; i++) await t.click('#tourNext');
    await t.snapshot('last', '#tour');
    t.check(await t.eval(`document.querySelector('#tabs [data-tab="settings"]').classList.contains('tour-at')`), 'the last step points at Settings');
    await t.click('#tourNext');
    t.check(await t.eval(`!(${shown}) && !document.querySelector('.tour-at') && localStorage.getItem('tour') === '"done"'`), 'Done closes it for good');
    await t.click('#tabs [data-tab="settings"]');
    await t.click('#tourBtn');
    t.check(await t.eval(`${shown}`), 'it can be replayed from Settings');
    await t.click('#tourSkip');
    t.check(await t.eval(`!(${shown})`), 'Skip closes it');
  },
};
