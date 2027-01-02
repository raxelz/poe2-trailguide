// A waystone in the price check popup (pricecheck.html): the waystone check's verdict at the top, as text, gone again for the next item.
module.exports = {
  name: 'price-waystone',
  page: 'pricecheck.html',
  async run(t) {
    await t.answer('priceData', { ok: false }); // the trade site's lists: none here, so the popup stops after the verdict
    const verdict = { light: 'red', title: 'Skip it', name: '', bad: ['Enfeeble curse', '<b>not markup</b>'], good: [], below: ['Pack size +18% (you want 20%+)'], other: ['Extra fire'], note: '' };
    await t.emit('price-waystone', verdict);
    await t.snapshot('red', '#way');
    t.check(await t.page(`!document.querySelector('#way').classList.contains('hidden') && document.querySelector('#way .title').textContent === 'Skip it'`), 'the verdict shows at the top');
    t.check(await t.page(`document.querySelectorAll('#way b').length === 1`), 'what an item says is shown as text, never as markup');

    // no rules yet: the popup has a button that opens the page where they are set
    await t.emit('price-waystone', { light: 'none', title: 'No rules set yet', name: '', bad: [], good: [], below: [], other: [], note: 'Click − on the mods you never want to run, then check again.', setup: true });
    await t.snapshot('no-rules', '#way');
    await t.click('#way button');
    t.check(await t.page(`window.__calls.some((c) => c[0] === 'priceRules')`), 'its button asks the app to open the waystone rules');

    await t.emit('price-waystone', { ...verdict, light: 'green', title: 'Good to run', bad: [], below: [], other: [] });
    t.check(await t.page(`document.querySelector('#way').classList.contains('green') && !document.querySelector('#way .list')`), 'the next verdict replaces the last one');

    // the verdict comes right behind the item, before the popup has read its settings: the item must not wipe it
    await t.page(`PC.load({ text: 'Item Class: Waystones\\nRarity: Rare\\nHate Resolve\\nWaystone (Tier 15)', league: '' }); PC.way({ light: 'green', title: 'Good to run', bad: [], good: [], below: [], other: [], note: '' }); 0`);
    await new Promise((r) => setTimeout(r, 200));
    t.check(await t.page(`!document.querySelector('#way').classList.contains('hidden')`), 'a verdict that arrives right after its item stays');

    await t.emit('price-item', { text: 'Item Class: Boots\nRarity: Rare\nDoom Trail\nCavalry Boots', league: '' });
    t.check(await t.page(`document.querySelector('#way').classList.contains('hidden')`), 'an item that is not a waystone has no verdict');
  },
};
