// The Crafting tab: crafting methods from creators (data/crafting.json), each with the video it comes from.
import { $, esc } from '../../lib/dom.js';

const list = (items, tag) => `<${tag}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;

// one method as a card: what you need, the steps, notes, and the video (pressed, it opens in the browser)
export function recipeHtml(r, open) {
  const by = r.by ? `<small>${esc(r.sub || '')}${r.sub ? ' · ' : ''}${esc(r.by)}</small>` : (r.sub ? `<small>${esc(r.sub)}</small>` : '');
  return `<details class="checkcard foldcard craft" id="craft-${esc(r.id)}"${open ? ' open' : ''}>
<summary><span class="hd"><b>${esc(r.title)}</b>${by}</span></summary>
${r.intro ? `<p>${esc(r.intro)}</p>` : ''}
${r.needs && r.needs.length ? `<h4>You need</h4>${list(r.needs, 'ul')}` : ''}
<h4>Steps</h4>${list(r.steps || [], 'ol')}
${r.notes && r.notes.length ? `<h4>Good to know</h4>${list(r.notes, 'ul')}` : ''}
${r.video ? `<p class="craftsrc">Video: <a href="#" data-url="${esc(r.video[1])}">${esc(r.video[0])}</a></p>` : ''}
</details>`;
}

export function createCrafting({ api }) {
  const Crafting = {
    data: null, ready: false,
    async show() {
      if (!this.data) this.data = (await api.data('crafting')) || { recipes: [] };
      this.draw();
    },
    draw() {
      const d = this.data || { recipes: [] }, rs = d.recipes || [];
      $('#craftBody').innerHTML = (d.intro ? `<p class="craftintro">${esc(d.intro)}</p>` : '') +
        (rs.length ? rs.map((r, i) => recipeHtml(r, rs.length === 1 || i === 0)).join('') : '<p class="craftintro">No methods yet.</p>');
      this.ready = true;
    },
  };
  return Crafting;
}
