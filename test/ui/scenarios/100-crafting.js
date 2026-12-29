// Crafting: the tab lists the methods of data/crafting.json, each with its steps and the video it comes from.
module.exports = {
  name: 'crafting',
  async run(t) {
    await t.fresh();
    await t.click('#tabs [data-tab="crafting"]');
    t.check(await t.eval(`document.querySelectorAll('#craftBody details.craft').length === 1`), 'a card for the method');
    t.check(await t.eval(`document.querySelector('#craftBody details.craft').open`), 'the first one is open');
    t.check(await t.eval(`document.querySelectorAll('#craftBody details.craft ol li').length === 6`), 'its steps are listed');
    t.check(await t.eval(`!!document.querySelector('#craftBody .craftsrc a[data-url^="https://www.youtube.com/"]')`), 'and the video it comes from');
    await t.snapshot('amulet-spirit-cycling', '#craftBody');
  },
};
