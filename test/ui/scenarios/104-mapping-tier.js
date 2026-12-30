// Mapping tab: the tier filter of the Maps and By map lists. Choosing a tier leaves only the runs of that tier (and the numbers made from them), "All tiers" brings them back, the choice is kept,
// and the By tier view has no such choice.
module.exports = {
  name: 'mapping-tier',
  async run(t) {
    await t.fresh();
    const at = Date.parse('2026-12-25T12:00:00Z');
    const run = (id, name, level, i) => ({ id, name, level, xp: 0, ups: 0, upTo: 0, spent: 600000, deaths: 0, done: false, result: '', at: at + i * 3600000, ex: false });
    const hist = [run('MapBog', 'Bog', 71, 0), run('MapBog', 'Bog', 71, 1), run('MapCrypt', 'Crypt', 72, 2), run('MapArid', 'Arid Plains', 75, 3), run('G3_10', 'The Trial of Chaos', 0, 4)];
    await t.eval(`(() => { MapRun.hist = ${JSON.stringify(hist)}; localStorage.setItem('mapRange', '"all"'); localStorage.setItem('mhView', '"maps"'); localStorage.removeItem('mhTier'); })()`);
    await t.click('#tabs [data-tab="mapping"]');
    await t.eval('MapRun.draw()');
    const names = () => t.eval(`[...document.querySelectorAll('#tmMaps .mhlist li:not(.hd):not(.day) .mn')].map((e) => e.textContent.replace(/[^A-Za-z ]/g, '').replace(/^ +| +$/g, '')).join(', ')`);
    const pick = (v) => t.eval(`(() => { const s = document.querySelector('#mhTier'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    t.check((await t.eval(`document.querySelector('#mhTier').options.length`)) === 5, 'All tiers, and the four tiers there are runs of (T9, T8, T7, none): ' + await t.eval(`[...document.querySelector('#mhTier').options].map((o) => o.textContent).join(' | ')`));
    t.check((await names()).split(', ').length === 5, 'every run is listed: ' + await names());

    await pick('7');
    t.check((await names()) === 'Bog, Bog', 'tier 7: only the two Bog runs: ' + await names());
    t.check((await t.eval(`JSON.parse(localStorage.getItem('mhTier'))`)) === '7' || (await t.eval(`localStorage.getItem('mhTier')`)) === '7', 'the choice is kept');
    await t.snapshot('tier-7', '#tmMaps');

    await t.eval(`localStorage.setItem('mhView', '"map"'); MapRun.draw()`);
    t.check((await names()) === 'Bog', 'By map keeps the filter: only Bog is a tier 7 map: ' + await names());
    await pick('0');
    t.check((await names()) === 'The Trial of Chaos', 'no tier: the trial: ' + await names());

    await pick('');
    t.check((await names()).split(', ').length === 4, 'all tiers again: ' + await names());

    await t.eval(`localStorage.setItem('mhView', '"tier"'); MapRun.draw()`);
    t.check(!(await t.eval(`!!document.querySelector('#mhTier')`)), 'By tier has no tier filter');
  },
};
