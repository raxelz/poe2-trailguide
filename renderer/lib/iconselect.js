import { esc } from './dom.js';
import { iconHtml } from './icons.js';

// A drop-down whose choices carry a picture. The <select> stays: the page reads it, sets it and listens to it, and it is the one that holds the choice; it is hidden, and
// this draws a button and a list from its options (an option's `data-img` is its picture). Pressing a choice sets the select and fires its change, as a person would.
// → { sync }: draw again from the select's options and value (call it after setting either).
export function iconSelect(sel) {
  if (sel._isel) return sel._isel;
  const wrap = document.createElement('div'); wrap.className = 'isel';
  wrap.innerHTML = '<button type="button" class="isb"></button><div class="ism hidden"></div>';
  sel.classList.add('isn'); sel.after(wrap);
  const btn = wrap.firstChild, menu = wrap.lastChild, item = (o) => `${iconHtml(o.dataset.img, o.text, 'ui')}<span>${esc(o.text)}</span>`;
  const sync = () => {
    const now = sel.selectedOptions[0];
    btn.innerHTML = now ? item(now) + '<i>▾</i>' : '';
    menu.innerHTML = [...sel.options].map((o) => `<button type="button" data-v="${esc(o.value)}" class="${o.selected ? 'on' : ''}">${item(o)}</button>`).join('');
  };
  btn.onclick = (e) => { e.stopPropagation(); menu.classList.toggle('hidden'); };
  menu.onclick = (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    menu.classList.add('hidden');
    if (sel.value !== b.dataset.v) { sel.value = b.dataset.v; sel.dispatchEvent(new Event('change')); }
    sync();
  };
  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) menu.classList.add('hidden'); });
  return (sel._isel = { sync });
}
