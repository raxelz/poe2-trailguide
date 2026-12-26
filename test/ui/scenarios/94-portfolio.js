// The Market's portfolio: what the portfolio key sends (the item the game copied) is added, valued with the prices of the page, counted again when the
// same thing is added twice, and edited from the list.
const stack = (name, n) => `Item Class: Stackable Currency\nRarity: Currency\n${name}\n--------\nStack Size: ${n}/20\n--------\nRight click this item then left click a modifiable item to apply it.`;
const RARE = 'Item Class: Rings\nRarity: Rare\nDoom Coil\nIron Ring\n--------\nItem Level: 75\n--------\n+40 to maximum Life';
const counts = `[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.children[3].textContent.trim()).join(',')`; // the Count column
const fire = (sel, ev, set) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 0; ${set} e.dispatchEvent(new Event(${JSON.stringify(ev)}, { bubbles: true })); return 1; })()`;

module.exports = { name: 'portfolio', async run(t) { await adding(t); await inspecting(t); await graphing(t); await byNameAndLosers(t); } };

// the key adds items; the same thing again is counted together; a count is edited
async function adding(t) {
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
    t.check(await t.eval(counts) === '3,20,1', 'the same thing added twice should be counted together');
    await t.snapshot('counted-together', '#pfolio');

    await t.emit('portfolio-add', stack('Chaos Orb', 6)); // the very same stack pressed again: counted once
    await t.wait(300);
    t.check(await t.eval(counts) === '3,20,1', 'the same stack pressed twice was added twice');
    t.check(/Already in your portfolio/.test(await t.eval(`document.querySelector('#toast').textContent`)), 'pressing the same stack twice should say it is already there');

    await t.click('#pfolio tr[data-id]'); // the count is edited in the position's details
    await t.wait(200);
    await t.eval(fire('#pfolio .pfdet .pfq', 'change', "e.value = '5';"));
    await t.wait(300);
    t.check(await t.eval(counts) === '5,20,1', 'the new count should show in the table: ' + await t.eval(counts));
    await t.snapshot('count-changed', '#pfolio');
    await t.click('#pfolio tr[data-id]');
    await t.wait(200);

    await t.emit('portfolio-add', 'this is not an item');
    await t.wait(200);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === 3, 'text that is not an item was added');

}

// a position opened, the other tabs, a removal
async function inspecting(t) {
    // press a position: its details open right under it, and pressing it again closes them
    t.check(await t.eval(`!document.querySelector('#pfolio .pfdet')`), 'no position should be open at first');
    await t.eval(`window.__other = document.querySelectorAll('#pfolio tr[data-id]')[1]; window.__img = document.querySelector('#pfolio tr[data-id] img')`);
    await t.click('#pfolio tr[data-id]');
    await t.wait(300);
    t.check(await t.eval(`document.querySelector('#pfolio tr.sel').nextElementSibling.classList.contains('pfdetrow')`), 'the details should open as the row right under the one pressed');
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]')[1] === window.__other && document.querySelector('#pfolio tr[data-id] img') === window.__img`), 'opening a position should not draw the rest again');
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfdet .pfq') && document.querySelectorAll('#pfolio tr.sel').length`) === 1, 'pressing a row should open its details and mark the row');
    await t.snapshot('position-open', '#pfolio');
    await t.click('#pfolio tr[data-id]');
    await t.wait(200);
    t.check(await t.eval(`!document.querySelector('#pfolio .pfdet')`), 'pressing the row again should close the details');

    // the other tabs: where the value is, and what was done
    await t.click('#pfolio [data-pft="alloc"]');
    await t.wait(200);
    t.check(await t.eval(`document.querySelectorAll('#pfolio .pfar').length`) > 2 && !(await t.eval(`document.querySelector('#pfolio table.pf')`)), 'the Allocation tab should list the kinds and the biggest positions');
    await t.snapshot('allocation', '#pfolio');
    await t.click('#pfolio [data-pft="act"]');
    await t.wait(200);
    const act = await t.eval(`document.querySelector('#pfolio table.act').textContent.replace(/\\s+/g, ' ')`);
    t.check(/Added/.test(act) && /Count changed/.test(act) && /Divine Orb/.test(act) && /Chaos Orb/.test(act), 'the Activity tab should list the adds and the count change: ' + act);
    await t.click('#pfolio [data-pft="pos"]');
    await t.wait(200);

    await t.click('#pfolio tr[data-id]');
    await t.wait(200);
    await t.eval(`document.querySelector('#pfolio .pfdet .pfx').click()`);
    await t.wait(300);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === 2, 'the Remove button did not take the item out');
    await t.click('#pfolio [data-pft="act"]');
    await t.wait(200);
    t.check(/Removed/.test(await t.eval(`document.querySelector('#pfolio table.act').textContent`)), 'the removal should be in the Activity tab');
    await t.snapshot('activity', '#pfolio');
    await t.click('#pfolio [data-pft="pos"]');
    await t.wait(200);
    await t.snapshot('one-removed', '#pfolio');

    // the list is kept: after a reload it is still there
    t.check(await t.eval(`JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /portfolio.*items/.test(k))) || '[]').length`) === 2, 'the portfolio was not saved');

}

// the graph, sorting, a longer range
async function graphing(t) {
    // the graph: the value of what you hold through the last 7 days (every row carries them), or how it performed
    const col = (cell) => t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.children[${cell}].querySelector('b').textContent.trim())`);
    t.check(await t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].filter((r) => !r.querySelector('.pfcheck')).every((r) => r.querySelector('.pfsp')) && document.querySelectorAll('#pfolio .pfsp').length > 0`), 'every priced row should have its own small graph');
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfchart') && document.querySelector('#pfrange .on').dataset.pfr + document.querySelector('#pfmode .on').dataset.pfm`) === '7value', 'the 7 day graph of the value should be the first thing shown');
    await t.snapshot('graph-value-7d', '#pfolio');
    // a short range comes out of the 7 days every row has: no fetching, and it names itself in the column
    await t.click('#pfrange [data-pfr="3"]');
    await t.wait(300);
    t.check(await t.eval(`document.querySelector('#pfolio th[data-sort="change"]').textContent.trim() + !!document.querySelector('#pfolio .pfchart') + !document.querySelector('#pfolio .pfwait')`) === '3 daystruetrue', 'the 3 day range should draw its graph from the 7 days and name itself in the column');
    await t.click('#pfrange [data-pfr="7"]');
    await t.wait(200);
    // the point under the pointer is told above the graph, and the line goes back to the last point when the pointer leaves
    const told = () => t.eval(`document.querySelector('#pfolio .pfrd span').textContent`);
    const last = await told();
    await t.eval(`document.querySelector('#pfolio .pfh').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))`);
    const first = await told();
    t.check(first !== last && first === await t.eval(`document.querySelector('#pfolio .pfh').dataset.tip`), 'pointing at the first point of the graph should tell its day and value: ' + first);
    t.check(await t.eval(`(() => { const x = document.querySelector('#pfolio .pftip'); return !!x && !x.hidden && x.textContent.startsWith(document.querySelector('#pfolio .pfh').dataset.tip) && x.offsetWidth > 0; })()`), 'a box with the value should show over the point under the pointer');
    await t.eval(`document.querySelector('#pfolio .pfh').dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))`);
    t.check(await t.eval(`document.querySelector('#pfolio .pftip').hidden`), 'the box should go when the pointer leaves');
    t.check(await told() === last, 'the line above the graph should go back to the last point when the pointer leaves');
    t.check(await t.eval(`document.querySelectorAll('#pfolio .pfchart text').length`) >= 6, 'the scale should be on both sides of the graph');
    await t.click('#pfmode [data-pfm="perf"]');
    await t.wait(200);
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfchart .pz') && document.querySelector('#pfmode .on').dataset.pfm`) === 'perf', 'Performance should draw the graph as % from the start, with a zero line');
    await t.snapshot('graph-performance-7d', '#pfolio');

    // sorting: a column once, the same column again for the other way
    const names = () => col(0);
    await t.eval(`window.__graph = document.querySelector('#pfolio .pfgraph')`);
    await t.click('#pfolio th[data-sort="name"]');
    t.check(await t.eval(`document.querySelector('#pfolio .pfgraph') === window.__graph`), 'sorting should only draw the table again, not the graph');
    const asc = await names();
    t.check(JSON.stringify(asc) === JSON.stringify([...asc].sort((a, b) => a.localeCompare(b))), 'Item should sort A to Z at the first press: ' + asc);
    await t.click('#pfolio th[data-sort="name"]');
    const desc = await names();
    t.check(JSON.stringify(desc) === JSON.stringify([...asc].reverse()), 'a second press should sort Z to A: ' + desc);
    await t.snapshot('sorted-by-name-down', '#pfolio');
    await t.click('#pfolio th[data-sort="qty"]');
    const qty = (await t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => +r.children[3].textContent.replace(/,/g, ''))`));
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
}

// the bar for adding by name, and the tab of what lost value
async function byNameAndLosers(t) {
    const submit = (name, n) => t.eval(`(() => { document.querySelector('#pfname').value = ${JSON.stringify(name)}; document.querySelector('#pfnum').value = ${JSON.stringify(String(n))}; document.querySelector('#pfaddf').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); return 1; })()`);
    await t.click('#pfolio [data-pft="pos"]');
    const before = await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`);
    await t.eval(`window.__peers.Prices.pool()[0].name`);
    const name = await t.eval(`window.__peers.Prices.pool().find((r) => !window.__peers.Prices.folio.some((e) => e.name === r.name)).name`);
    await submit(name, 2);
    await t.wait(300);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === before + 1, 'adding by name should put the item in: ' + name);
    await submit(name, 3);
    await t.wait(300);
    t.check(await t.eval(`window.__peers.Prices.folio.find((e) => e.name === ${JSON.stringify(name)}).qty`) === 5, 'adding the same name again should add to its count, not be taken for the same stack');
    t.check(await t.eval(`document.querySelector('#pfname').value === '' && document.querySelector('#pfnum').value === '1'`), 'the boxes should be empty after an add');
    await submit('there is no such item', 1);
    t.check(/No item called/.test(await t.eval(`document.querySelector('#toast').textContent`)), 'a name that has no price should say so');
    t.check(await t.eval(`document.querySelector('#pfname').value`) === 'there is no such item', 'what was typed should stay when it was not added');
    t.check(await t.eval(`document.querySelectorAll('#pfnames option').length`) > 0, 'the names that can be typed should be offered');

    await t.eval(`window.__peers.Prices.pool().forEach((r) => { r.sparkRaw = [0, -2, -4, -6, -8, -10, -12]; r.spark = r.sparkRaw; r.chRaw = r.ch = -12; })`); // everything fell this week
    await t.click('#pfrange [data-pfr="7"]');
    await t.click('#pfolio [data-pft="loss"]');
    await t.wait(300);
    const loss = await t.eval(`({ sum: !!document.querySelector('#pfolio .pfsum'), rows: document.querySelectorAll('#pfolio table.pf tbody tr').length, pos: document.querySelectorAll('#pfolio tr[data-id]').length, on: document.querySelector('#pfolio .pftabs .on').dataset.pft })`);
    t.check(loss.sum && loss.on === 'loss' && loss.pos === 0, 'the Losers tab should say what lost value and have no position rows: ' + JSON.stringify(loss));
    t.check(await t.eval(`document.querySelectorAll('#pfolio th[data-lsort]').length`) === 5, 'the columns of the Losers tab should be sortable');
    await t.click('#pfolio th[data-lsort="name"]');
    await t.wait(200);
    t.check(await t.eval(`window.__peers.Prices.folioPref.lsort.key + document.querySelector('#pfolio th[data-lsort=name]').textContent`) === 'nameItem ▲', 'pressing a column should sort by it: ' + await t.eval(`window.__peers.Prices.folioPref.lsort.key + document.querySelector('#pfolio th[data-lsort=name]').textContent`));
    await t.snapshot('losers', '#pfolio');
}
