// The card of the waystone check (waycheck.html): the light, the name, what is bad and good, and its height told to the app.
module.exports = {
  name: 'waycheck-card',
  page: 'waycheck.html',
  async run(t) {
    const verdict = { light: 'red', title: 'Don’t run', name: 'Desolate Route · Waystone (Tier 15)', bad: ['Enfeeble curse'], good: ['Waystone drop chance +115% (you want 100%+)'],
      below: ['Pack size +18% (you want 20%+)'], other: ['Extra fire', '<b>not markup</b>'], note: '' };
    await t.emit('waycheck', verdict);
    await t.snapshot('red', '#card');
    t.check(await t.page(`window.__calls.some((c) => c[0] === 'waycheckSize' && c[1] > 60)`), 'the card says how tall it is');
    t.check(await t.page(`document.querySelectorAll('#card b').length === 1`), 'what an item says is shown as text, never as markup');

    await t.emit('waycheck', { light: 'none', title: 'That is not a waystone', name: '', bad: [], good: [], below: [], other: [], note: 'Point at a waystone and press the key again.' });
    await t.snapshot('not-a-waystone', '#card');
    t.check(await t.page(`!document.querySelector('#card .list')`), 'the next verdict replaces the last one');
  },
};
