// What a button of the Regex tool can be: not picked (no key in the selection), true = the search has to find it, or 'no' = the search
// leaves out whatever has it. A click goes round the three, starting with what the page is mostly used for; a right click goes straight
// to the other one.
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
  chip.onclick = () => set(only ? !sel[key] : following(sel[key], first));
  chip.oncontextmenu = (e) => {
    e.preventDefault();
    if (!only) set(sel[key] === other(first) ? false : other(first));
  };
}
