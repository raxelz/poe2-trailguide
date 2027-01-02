// The waystone check key in the overlay's page: the copied waystone is judged by the marks of Tools → Regex → Waystones, and the verdict
// is sent on to the card by the mouse.
const WAYSTONE = ['Item Class: Waystones', 'Rarity: Rare', 'Desolate Route', 'Waystone (Tier 15)', '--------', 'Pack Size: +18% (augmented)', '--------',
  'Monsters deal 7% of Damage as Extra Fire', 'Players are periodically Cursed with Enfeeble'].join('\n');
const sign = (label, to) => `[...document.querySelectorAll('#rxWaystone .chip')].find((c) => c.textContent === '${label}').querySelector('[data-to="${to}"]').click()`;
const shown = `(window.__calls.filter((c) => c[0] === 'waycheckShow').at(-1)?.[1] ?? null)`;
const last = `JSON.stringify(${shown})`;

module.exports = {
  name: 'waystone-check',
  async run(t) {
    await t.fresh();
    await t.emit('waystone-check', WAYSTONE);
    t.check(JSON.parse(await t.eval(last)).title === 'Nothing marked yet', 'nothing marked: no verdict');

    await t.click('#tabs [data-tab="regex"]');
    await t.click('#rxMode [data-m="waystone"]');
    await t.eval(sign('Enfeeble curse', 'out'));
    await t.emit('waystone-check', WAYSTONE);
    const verdict = JSON.parse(await t.eval(last));
    t.check(verdict.light === 'red' && verdict.bad.join() === 'Enfeeble curse', 'a mod marked − turns it red');
    await t.state('verdict', shown);

    await t.click('#rxClear');
    await t.eval(sign('Extra cold', 'out'));
    await t.emit('waystone-check', WAYSTONE);
    t.check(JSON.parse(await t.eval(last)).light === 'green', 'without that mark it is green');
  },
};
