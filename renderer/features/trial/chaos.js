// Inside the Trial of Chaos (the area G3_10: level 38 in Act 3, 75 to 80 in the endgame).
// The game log has no rooms or modifiers for it. All it has is what the Trialmaster says: "Halfway? Impressive.", "Your final trial begins!" and, on a win,
// "approach the Altar and receive Chaos' blessing". Trial (trial.js) keeps the state this makes; it is plain data: { stage: '' | 'half' | 'final', won, taken, endgame }.
import { esc } from '../../lib/dom.js';

// entering an area: the state of a new trial, or none when it is any other area
export function chaosStart(id, level) { return id === 'G3_10' ? { stage: '', won: false, taken: 0, endgame: level >= 60 } : null; }

// a line of the Trialmaster: true when it changed what the card says
export function chaosSay(c, text) {
  if (/approach the altar and receive chaos/i.test(text)) { if (c.won) return false; c.won = true; return true; }
  if (/^your final trial begins/i.test(text)) { c.stage = 'final'; return true; }
  if (/^halfway\?/i.test(text) && c.stage !== 'final') { c.stage = 'half'; return true; }
  return false;
}

// the card shown while you are inside
export function chaosHtml(c) {
  const state = c.won ? 'Blessing received' : c.stage === 'final' ? 'Final trial' : c.stage === 'half' ? 'Halfway' : 'Trial ongoing';
  const taken = c.taken ? `<li><b>${c.taken}</b> Ascendancy passive${c.taken > 1 ? 's' : ''} taken.</li>` : '';
  const tips = c.won
    ? `<li><b>Approach the Altar</b> and receive Chaos' blessing, then spend your Ascendancy points.</li>${taken}`
    : `<li>The Trialmaster tells you how far you are: <b>Halfway</b>, then <b>Your final trial begins</b>. When you win he sends you to the Altar.</li>`
      + (c.endgame ? '<li>The clock and your deaths are on the map card. If you leave without winning, mark the run Failed there.</li>' : '');
  return `<div class="th"><b>Trial of Chaos<span class="more-i" title="${esc('Read from what the Trialmaster says in the game log: it has no rooms or modifiers in it')}">ⓘ</span></b><span class="keys"><i>${state}</i></span></div><ul>${tips}</ul>`;
}
