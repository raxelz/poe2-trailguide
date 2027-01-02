// What a button of the Regex tool can be: not picked (no key in the selection), true = the search has to find it, or 'no' = the search
// leaves out whatever has it. A mod's button has a + and a − for the two; a click elsewhere on it goes round the three, starting with what
// the page is mostly used for, and a right click goes straight to the other one.
export const OUT = 'no';

const other = (first) => (first === true ? OUT : true);
const following = (now, first) => {
  if (!now) return first;
  return now === first ? other(first) : false;
};

export const chipClass = (state) => {
  if (state === OUT) return 'not';
  return state ? 'on' : '';
};

// the + and − on a mod's button. The style sheet draws the signs, so the button's text stays the mod's name.
export const signs = (state) => `<button type="button" class="pm" data-to="in" aria-pressed="${state === true}" title="Look for it"></button>`
  + `<button type="button" class="pm" data-to="out" aria-pressed="${state === OUT}" title="Rule it out"></button>`;

// set a button's state; `single` is the group's index where only one of its buttons can be asked for at a time
function choose(sel, key, to, single) {
  if (to === true && single) {
    for (const k of Object.keys(sel)) if (k.startsWith(single + ':') && sel[k] === true) delete sel[k];
  }
  if (to) sel[key] = to; else delete sel[key];
}

// make a chip work; `only` is for the buttons that can be asked for but not ruled out (a minimum, a kind)
export function wireChip(chip, { sel, key, first = true, single = '', only = false, done }) {
  const set = (to) => { choose(sel, key, to, single); done(); };
  const toggle = (to) => set(sel[key] === to ? false : to);
  const sign = (e) => e?.target?.dataset?.to; // which of + and − was pressed, if one was
  chip.onclick = (e) => {
    if (sign(e)) toggle(sign(e) === 'out' ? OUT : true);
    else set(only ? !sel[key] : following(sel[key], first));
  };
  chip.oncontextmenu = (e) => {
    e.preventDefault();
    if (!only && !sign(e)) toggle(other(first));
  };
}
