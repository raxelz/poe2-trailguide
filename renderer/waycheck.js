// The waystone check's card (main/waycheck.js): the light, its words, and what is good and bad about the waystone. The overlay's page works
// that out; this page draws it and says how tall it is. (Not waiting for a frame to be drawn: a window not yet shown draws none.)
(() => {
  const card = document.getElementById('card');
  const MARK = { red: '✕', yellow: '!', green: '✓', none: '?' };
  const LISTS = [['bad', 'Mods you rule out'], ['good', 'Mods you want'], ['below', 'Below your minimum']];

  const add = (parent, tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };

  window.api.onWaycheck((r) => {
    card.className = r.light;
    card.textContent = '';
    const head = add(card, 'div', 'head');
    add(head, 'span', 'light', MARK[r.light]);
    add(head, 'b', 'title', r.title);
    if (r.name) add(card, 'div', 'name', r.name);
    for (const [key, label] of LISTS) {
      if (!r[key].length) continue;
      const list = add(card, 'div', 'list ' + key);
      add(list, 'h4', '', label);
      for (const text of r[key]) add(list, 'div', 'line', text);
    }
    if (r.note) add(card, 'div', 'note', r.note + (r.setup ? ' It is on Tools → Regex → Waystones.' : '')); // this card takes no clicks, so it can only say where
    window.api.waycheckSize(Math.ceil(card.getBoundingClientRect().height));
  });
})();
