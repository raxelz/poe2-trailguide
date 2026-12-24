import { esc } from '../../lib/dom.js';

// seconds as m:ss
export const mmss = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
// **bold** and [[a term]] (click it for what it means)
export const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[\[(.+?)\]\]/g, (m, t) => `<a href="#" class="moterm" data-term="${t}">${t}</a>`);
