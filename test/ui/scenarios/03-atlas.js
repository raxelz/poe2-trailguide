// every atlas tree, then picking things in the core tree
module.exports = {
  name: 'atlas',
  async run(t) {
    await t.click('#tabs [data-tab="atlas"]');
    await t.wait(600);
    const ids = await t.eval('Atlas.data.maps.map((m) => m.id)');
    for (const id of ids) {
      await t.eval(`Atlas.map = ${JSON.stringify(id)}; Atlas.draw(); 1`);
      await t.wait(200);
      await t.snapshot('tree-' + id, '#tab-atlas');
    }
    await t.eval(`Atlas.map = 'core'; Atlas.draw(); 1`);
    await t.eval(`document.querySelectorAll('#atBody .attake[data-take]').forEach((b, i) => { if (i < 3) b.click(); }); 1`);
    await t.wait(200);
    await t.snapshot('core-after-taking-three', '#tab-atlas');
    await t.eval(`document.querySelectorAll('#atBody .atopt[data-k]').forEach((b, i) => { if (i === 1) b.click(); }); 1`);
    await t.wait(200);
    await t.snapshot('core-after-picking-an-option', '#tab-atlas');
  },
};
