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
    t.check(await t.eval(`JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /portfolio.*items/.test(k))) || '[]').length`) === 2, 'the portfolio was not saved');

    // the graph: the value of what you hold through the last 7 days (every row carries them), or how it performed
    const col = (cell) => t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.children[${cell}].textContent.trim().replace(/\\s+/g, ' '))`);
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfchart') && document.querySelector('#pfrange .on').dataset.pfr + document.querySelector('#pfmode .on').dataset.pfm`) === '7value', 'the 7 day graph of the value should be the first thing shown');
    await t.snapshot('graph-value-7d', '#pfolio');
    await t.click('#pfmode [data-pfm="perf"]');
    await t.wait(200);
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfchart .pz') && document.querySelector('#pfmode .on').dataset.pfm`) === 'perf', 'Performance should draw the graph as % from the start, with a zero line');
    await t.snapshot('graph-performance-7d', '#pfolio');

    // sorting: a column once, the same column again for the other way
    const names = () => col(1);
    await t.click('#pfolio th[data-sort="name"]');
    const asc = await names();
    t.check(JSON.stringify(asc) === JSON.stringify([...asc].sort((a, b) => a.localeCompare(b))), 'Item should sort A to Z at the first press: ' + asc);
    await t.click('#pfolio th[data-sort="name"]');
    const desc = await names();
    t.check(JSON.stringify(desc) === JSON.stringify([...asc].reverse()), 'a second press should sort Z to A: ' + desc);
    await t.snapshot('sorted-by-name-down', '#pfolio');
    await t.click('#pfolio th[data-sort="qty"]');
    const qty = (await t.eval(`[...document.querySelectorAll('#pfolio .pfq')].map((i) => +i.value)`));
    t.check(qty.every((x, i) => i === 0 || qty[i - 1] >= x), 'Count should start with the most: ' + qty);
    t.check(await t.eval(`window.__peers.Prices.folioPref.sort.key`) === 'qty', 'the sort should be remembered');

    // a longer range needs each item's own history (only the exchange has one): asked for, shown, and kept
    await t.eval(`(async () => {
      const base = await window.api.ninja('/stash/current/item/overview'); // the stub answers every list with the same one
      const DAY = 864e5, now = Date.now();
      const pairs = [{ id: 'divine', history: Array.from({ length: 20 }, (_, i) => ({ timestamp: new Date(now - (19 - i) * DAY).toISOString(), rate: 0.03648 * (0.8 + 0.2 * i / 19), volumePrimaryValue: 1000 })) }];
      window.__answer('ninja', (rel) => (rel.includes('/details') ? { ok: true, at: now, data: { pairs } } : rel === '/leagues' ? { ok: true, data: [{ id: 'Test League', name: 'Test League' }] } : base));
    })()`);
    await t.click('#pfolio th[data-sort="value"]');
    await t.click('#pfmode [data-pfm="value"]');
    await t.click('#pfrange [data-pfr="14"]');
    await t.wait(1200);
    const long = await t.eval(`({ graph: !!document.querySelector('#pfolio .pfchart'), waiting: !!document.querySelector('#pfolio .pfwait'), range: document.querySelector('#pfrange .on').dataset.pfr, head: document.querySelector('#pfolio th[data-sort="change"]').textContent.trim(), saved: localStorage.getItem(Object.keys(localStorage).find((k) => /portfolio.range/.test(k))) })`);
    t.check(long.graph && !long.waiting && long.range === '14' && long.head === '14 days' && long.saved === '"14"', 'the 14 day range should show its graph, name itself in the column and be kept: ' + JSON.stringify(long));
    await t.snapshot('range-14-days', '#pfolio');
  },
};
