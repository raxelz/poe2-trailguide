// The Market's portfolio: what the portfolio key sends (the item the game copied) is added, valued with the prices of the page, counted again when the
// same thing is added twice, and edited from the list.
const stack = (name, n) => `Item Class: Stackable Currency\nRarity: Currency\n${name}\n--------\nStack Size: ${n}/20\n--------\nRight click this item then left click a modifiable item to apply it.`;
const RARE = 'Item Class: Rings\nRarity: Rare\nDoom Coil\nIron Ring\n--------\nItem Level: 75\n--------\n+40 to maximum Life';
const fire = (sel, ev, set) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 0; ${set} e.dispatchEvent(new Event(${JSON.stringify(ev)}, { bubbles: true })); return 1; })()`;

module.exports = {
  name: 'portfolio',
  async run(t) {
    await t.click('#tabs [data-tab="prices"]');
    await t.wait(1500);
    await t.click('#pview [data-v="folio"]');
    await t.wait(500);
    await t.snapshot('empty', '#tab-prices');

    await t.emit('portfolio-add', stack('Divine Orb', 3));
    await t.emit('portfolio-add', stack('Chaos Orb', 14));
    await t.emit('portfolio-add', RARE);
    await t.wait(500);
    await t.snapshot('three-things', '#pfolio');

    await t.emit('portfolio-add', stack('Chaos Orb', 6)); // the same thing again: 14 + 6
    await t.wait(300);
    t.check(await t.eval(`document.querySelector('#pfolio tr[data-id] .pfq') && [...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.querySelector('.pfq').value).join(',')`) === '3,20,1', 'the same thing added twice should be counted together');
    await t.snapshot('counted-together', '#pfolio');

    await t.emit('portfolio-add', stack('Chaos Orb', 6)); // the very same stack pressed again: counted once
    await t.wait(300);
    t.check(await t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.querySelector('.pfq').value).join(',')`) === '3,20,1', 'the same stack pressed twice was added twice');
    t.check(/Already in your portfolio/.test(await t.eval(`document.querySelector('#toast').textContent`)), 'pressing the same stack twice should say it is already there');

    await t.eval(fire('#pfolio tr[data-id] .pfq', 'change', "e.value = '5';"));
    await t.wait(300);
    await t.snapshot('count-changed', '#pfolio');

    await t.emit('portfolio-add', 'this is not an item');
    await t.wait(200);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === 3, 'text that is not an item was added');

    await t.eval(`document.querySelector('#pfolio tr[data-id] .pfx').click()`);
    await t.wait(300);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === 2, 'the ✕ button did not take the item out');
    await t.snapshot('one-removed', '#pfolio');

    // the list is kept: after a reload it is still there
    t.check(await t.eval(`JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /portfolio/.test(k))) || '[]').length`) === 2, 'the portfolio was not saved');
  },
};
