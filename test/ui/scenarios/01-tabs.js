// every tab as it first opens, with nothing played yet
const TABS = ['character', 'campaign', 'guides', 'mapping', 'atlas', 'money', 'prices', 'tools', 'regex', 'timer', 'settings'];

module.exports = {
  name: 'tabs',
  async run(t) {
    await t.snapshot('header', '#tabs');
    for (const tab of TABS) {
      await t.click(`#tabs [data-tab="${tab}"]`);
      await t.wait(500);
      await t.snapshot(tab, '#tab-' + tab, tab === 'prices' ? { keep: [{ sel: '#ptable tbody tr', n: 30 }] } : {});
    }
  },
};
