// Reading Client.txt: who is playing and where (the catch-up), the new lines as the game writes them (the tail), the run's spoken lines and rewards
// (scan), and the area loads for the speedrun timer (areas).
//
// createLogTail({ fs, parser, send }) → { start(path), stop(), ready(), path(), catchup(), scan(path), areas(path, sinceStamp), battles(path, sinceStamp) }
//   start(path)  answers at once (is there a file); the catch-up and the friends are read in turns with the rest of the program after that, and ready() answers when that is done
//   parser   a createLogParser() from main/logparse.js: what a line means, and who counts as a friend
//   send     send(type, data): hands an event to the page (zone, area, level, named, reward, say, key...)
//   fs       the real one unless a test hands in another (watchFile / unwatchFile / statSync / openSync / readSync / closeSync)
const nodeFs = require('fs');
const { GEN_RE, LEVEL_RE, NAME_RE } = require('./logparse.js');

// lets the rest of the main process (the page's calls, the hotkeys, the tray) have a turn before the work goes on
const yieldToLoop = () => new Promise((r) => setImmediate(r));
const LINES_PER_TURN = 8000, PIECE = 512 * 1024;

// parser.parseLines(text, send) for a long text, a piece (about 512 KB, cut after a line) at a time with a turn for the rest of the program between
// the pieces. The same events come out in the same order: the friends named anywhere in the text are noted first, as parseLines does for its own text.
async function parseInTurns(parser, text, send) {
  parser.noteOthers(text);
  for (let pos = 0; pos < text.length;) {
    const nl = text.indexOf('\n', pos + PIECE), end = nl < 0 ? text.length : nl + 1;
    parser.parseLines(text.slice(pos, end), send, true);
    pos = end;
    if (pos < text.length) await yieldToLoop();
  }
}

// Background scan for the "potentially done" hints: spoken lines and rewards from the current character's run
// (since the log last named a different character), each tagged with the zone it happened in. Reads in 4 MB steps and yields
// between them, so the window never stalls; a 60 MB log takes well under a second of work.
async function scanRun(fs, parser, learn, p) {
  if (!p) return [];
  const st = fs.statSync(p), CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024;
  const events = [], fd = fs.openSync(p, 'r');
  try {
    // 1. whose log is this? The current character is the last one named in the log; the window starts right
    // after the last line that names somebody else. No other name = same character, however many sessions.
    await learn(p);
    let start = Math.max(0, st.size - MAX), cur = null;
    search: for (let end = st.size; end > 0 && st.size - end < MAX;) {
      const from = Math.max(0, end - CH), buf = Buffer.alloc(end - from);
      fs.readSync(fd, buf, 0, buf.length, from);
      const text = buf.toString('latin1'), found = [], re = new RegExp(NAME_RE.source, 'g'); // latin1 keeps string index = byte offset
      let m; while ((m = re.exec(text))) if (!parser.isOther(m[1])) found.push({ name: m[1], at: m.index + m[0].length });
      for (let k = found.length - 1; k >= 0; k--) {
        if (cur === null) cur = found[k].name;
        else if (found[k].name !== cur) {
          const nl = text.indexOf('\n', found[k].at);
          start = from + (nl < 0 ? text.length : nl + 1);
          break search;
        }
      }
      if (from === 0) break;
      end = from + 512; // overlap, so a line cut by the step edge is still seen whole
      await yieldToLoop();
    }
    // 2. read forward from there, line by line, remembering the zone
    let zone = '', carry = Buffer.alloc(0);
    for (let pos = start; pos < st.size && events.length < 50000;) {
      const buf = Buffer.alloc(Math.min(CH, st.size - pos));
      fs.readSync(fd, buf, 0, buf.length, pos); pos += buf.length;
      const all = Buffer.concat([carry, buf]), nl = pos >= st.size ? all.length - 1 : all.lastIndexOf(10);
      if (nl < 0) { carry = all; continue; }
      carry = all.subarray(nl + 1);
      await parseInTurns(parser, all.subarray(0, nl + 1).toString('utf8'), (t, d) => {
        if (t === 'zone') { zone = d.zone; events.push({ t, d, zone }); }
        else if (t === 'say' || t === 'reward' || t === 'area' || t === 'key' || t === 'nokey' || t === 'passive') events.push({ t, d, zone });
      });
      await yieldToLoop();
    }
  } finally { fs.closeSync(fd); }
  return events;
}

// Every area load, zone name and death of the character since a moment, oldest first, read forward from the start of the log: what the Conquerors' battles played before the app knew them are made of.
// [{ t: 'area', time, id, level, seed } | { t: 'zone', time, zone } | { t: 'death', time }]. The friends' deaths are not the character's (the parser knows who the friends are).
async function battleEvents(fs, parser, learn, p, sinceStamp) {
  if (!p) return [];
  let st, fd; try { st = fs.statSync(p); fd = fs.openSync(p, 'r'); } catch { return []; }
  const CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024, out = [];
  try {
    await learn(p);
    let carry = Buffer.alloc(0);
    for (let pos = Math.max(0, st.size - MAX); pos < st.size;) {
      const buf = Buffer.alloc(Math.min(CH, st.size - pos));
      fs.readSync(fd, buf, 0, buf.length, pos); pos += buf.length;
      const all = Buffer.concat([carry, buf]), nl = pos >= st.size ? all.length - 1 : all.lastIndexOf(10);
      if (nl < 0) { carry = all; continue; }
      carry = all.subarray(nl + 1);
      await parseInTurns(parser, all.subarray(0, nl + 1).toString('utf8'), (t, d) => {
        if (sinceStamp && d.time && d.time < sinceStamp) return;
        if (t === 'area') out.push({ t, time: d.time, id: d.id, level: d.level, seed: d.seed });
        else if (t === 'zone') out.push({ t, time: d.time, zone: d.zone });
        else if (t === 'named' && d.time) out.push({ t: 'death', time: d.time });
      });
      await yieldToLoop();
    }
  } finally { fs.closeSync(fd); }
  return out;
}

// the friends seen in the newest part of the log (read before anything decides who is playing). A step at a time, with a turn for the rest of the
// program between steps; the friends of the log read before are replaced by these at the end (unless another reading was asked for meanwhile).
async function learnOthers(fs, parser, p, stillWanted) {
  const found = new Set();
  try {
    const st = fs.statSync(p), CH = 4 * 1024 * 1024, MAX = 128 * 1024 * 1024, fd = fs.openSync(p, 'r');
    try {
      for (let end = st.size; end > 0 && st.size - end < MAX; end -= CH) {
        const from = Math.max(0, end - CH), buf = Buffer.alloc(end - from);
        fs.readSync(fd, buf, 0, buf.length, from);
        for (const name of parser.othersIn(buf.toString('latin1'))) found.add(name);
        if (from === 0) break;
        end += 512; // overlap, so a line cut by the step edge is still seen whole
        await yieldToLoop();
      }
    } finally { fs.closeSync(fd); }
  } catch (e) { console.error(e); }
  if (stillWanted()) parser.replaceOthers(found);
}

// catch-up: newest zone, area level and character level. Read the log backwards in 4 MB steps
// (up to 256 MB) until a level-up line is found, so the level is known even after long sessions.
async function catchUp(fs, parser, p, size) {
  let lastZone = null, lastLevel = null, lastArea = null, name = null, fresh = false, done = false, deaths = 0;
  const CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024, fd = fs.openSync(p, 'r');
  const ms = (t) => Date.parse(String(t).replace(/\//g, '-').replace(' ', 'T'));
  try {
    for (let end = size; end > 0 && size - end < MAX && !done; end -= CH) {
      const start = Math.max(0, end - CH), buf = Buffer.alloc(end - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      let text = buf.toString('utf8');
      if (start > 0) text = text.slice(text.indexOf('\n') + 1); // first line may be cut off; the previous step overlaps it
      let z = null, a = null, slain = 0; const ev = [];
      await parseInTurns(parser, text, (t, d) => {
        if (t === 'zone') z = d;
        else if (t === 'area') { a = d; slain = 0; if (d.id === 'G1_1') ev.push({ k: 'start', time: d.time }); }
        else if (t === 'level') ev.push({ k: 'level', name: d.name, d });
        else if (t === 'named') { slain++; ev.push({ k: 'named', name: d.name, slain: true, time: d.time }); }
        else if (t === 'reward' && d.who) ev.push({ k: 'named', name: d.who });
      });
      if (!lastZone) lastZone = z;
      if (!lastArea) { if (a) lastArea = { ...a, deaths: deaths + slain }; else deaths += slain; } // your deaths since you entered the area
      // Who is playing? The newest line that names somebody (a level-up, a death, a reward). The level comes from the newest
      // level-up of that same name. The campaign's first area (G1_1) newer than all of these, with nobody named after it, is a
      // character that has not been named yet (the level-ups further back are somebody else's) - unless it is just the
      // respawn after a death in The Riverbank.
      for (let i = ev.length - 1; i >= 0 && !done; i--) {
        const e = ev[i];
        if (e.k === 'start') {
          const prev = ev[i - 1];
          if (prev && prev.slain && ms(e.time) - ms(prev.time) <= 30000) continue;
          if (!name) fresh = true;
          done = true;
        } else if (!name) { name = e.name; if (e.k === 'level') { lastLevel = e.d; done = true; } }
        else if (e.name !== name) done = true;
        else if (e.k === 'level') { lastLevel = e.d; done = true; }
      }
      if (start === 0) break;
      end += 4096; // small overlap so a line split across steps is still seen whole
    }
  } finally { fs.closeSync(fd); }
  return { lastZone, lastLevel, lastArea, name, fresh };
}

// the lines the game added since the last look (never more than the last 1 MB of them), handed to the page as events
function readNew(fs, parser, send, tail, p, cur) {
  if (cur.size < tail.pos) tail.pos = 0; // log rotated / truncated
  if (cur.size === tail.pos) return;
  try {
    const from = Math.max(tail.pos, cur.size - 1024 * 1024); // never read more than 1 MB at once
    const fd = fs.openSync(p, 'r'), len = cur.size - from, buf = Buffer.alloc(len);
    try { fs.readSync(fd, buf, 0, len, from); } finally { fs.closeSync(fd); }
    tail.pos = cur.size;
    parser.parseLines(buf.toString('utf8'), (t, d) => send(t, d));
  } catch (e) { console.error(e); }
}

// what one line of the log means to the speedrun timer: an area load, a level-up, or nothing
function timerEvent(line) {
  const m = line.match(GEN_RE);
  if (m) return { time: line.slice(0, 19), id: m[2], level: +m[1] };
  const l = line.match(LEVEL_RE);
  return l ? { time: line.slice(0, 19), lvlName: l[1], level: +l[3] } : null;
}

// the speedrun timer: every area load since a moment (or since the newest Riverbank start), read backwards from the log.
// Gives the rest of the main process a turn every few thousand lines: a 15 MB log takes about 70 ms in one go, and nothing else is answered meanwhile.
async function areas(fs, p, sinceStamp) {
  if (!p) return [];
  const out = [], seen = new Set(), CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024;
  let st, fd; try { st = fs.statSync(p); fd = fs.openSync(p, 'r'); } catch { return []; }
  try {
    let done = false;
    for (let end = st.size; end > 0 && st.size - end < MAX && !done; end -= CH) {
      const start = Math.max(0, end - CH), buf = Buffer.alloc(end - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      let text = buf.toString('utf8'); if (start > 0) text = text.slice(text.indexOf('\n') + 1);
      const chunk = [], lines = text.split(/\r?\n/);
      for (let k = 0; k < lines.length; k++) {
        if (k % LINES_PER_TURN === LINES_PER_TURN - 1) await yieldToLoop();
        const e = timerEvent(lines[k]); if (e) chunk.push(e);
      }
      // newest first while walking back
      for (let i = chunk.length - 1; i >= 0; i--) {
        const e = chunk[i];
        if (sinceStamp ? e.time < sinceStamp : false) { done = true; break; }
        const key = e.time + '|' + (e.id || 'L' + e.level + e.lvlName); if (!seen.has(key)) { seen.add(key); out.push(e); }
        if (!sinceStamp && e.id === 'G1_1') { done = true; break; }
      }
      if (start === 0) break;
      end += 4096;
    }
  } finally { fs.closeSync(fd); }
  if (!sinceStamp && !out.some((e) => e.id === 'G1_1')) return []; // no campaign start found
  return out.reverse();
}

function createLogTail({ fs = nodeFs, parser, send }) {
  let tail = null, catchup = null, learnedFor = '', learning = Promise.resolve(), learnings = 0, starting = Promise.resolve();
  // the friends seen in the log (read before anything decides who is playing): once per log, unless asked again. Answers when the reading is done.
  const learn = (p, force) => {
    if (!force && learnedFor === p) return learning;
    learnedFor = p;
    const mine = ++learnings;
    learning = learnOthers(fs, parser, p, () => mine === learnings);
    return learning;
  };
  // answers when the newest reading is done (one asked for while this waited counts, so what the scan sees is never half known)
  const learned = async (p) => { for (;;) { const l = learn(p); await l; if (l === learning) return; } };

  function stopTail() { if (tail) { fs.unwatchFile(tail.path); tail = null; } }
  // Follows the log. The answer is quick (is there a file); then, in turns with the rest of the program, who the friends are and what the log
  // said last (the catch-up) are read and handed to the page, and only then are new lines followed. ready() answers when all of that is done.
  function startTail(p) {
    stopTail();
    if (!p) return { ok: false, error: 'No Client.txt path set' };
    let st; try { st = fs.statSync(p); } catch { return { ok: false, error: 'File not found: ' + p }; }
    const mine = tail = { path: p, pos: st.size };
    starting = (async () => {
      await learn(p, true); // who is a friend in this log, before anything decides who is playing
      if (tail !== mine) return; // stopped or started again meanwhile: that one carries on
      try {
        const { lastZone, lastLevel, lastArea, name, fresh } = await catchUp(fs, parser, p, st.size);
        if (tail !== mine) return;
        // remembered so the window can ask for it once it's ready (it may still be loading right now)
        catchup = { level: lastLevel, name, fresh, area: lastArea && { ...lastArea, catchup: true }, zone: lastZone && { ...lastZone, catchup: true } };
        if (lastLevel) send('level', lastLevel); else if (name) send('named', { name });
        if (lastArea) send('area', catchup.area);
        if (lastZone) send('zone', catchup.zone);
      } catch (e) { console.error(e); }
      if (tail !== mine) return;
      fs.watchFile(p, { interval: 300 }, (cur) => {
        if (tail !== mine) return;
        readNew(fs, parser, send, tail, p, cur);
      });
    })();
    return { ok: true, path: p };
  }

  return { start: startTail, stop: stopTail, ready: () => starting, path: () => (tail ? tail.path : null), catchup: () => catchup, scan: (p) => scanRun(fs, parser, learned, p), areas: (p, sinceStamp) => areas(fs, p, sinceStamp), battles: (p, sinceStamp) => battleEvents(fs, parser, learned, p, sinceStamp) };
}

module.exports = { createLogTail };
