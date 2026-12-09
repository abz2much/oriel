/* Security page: pure logic, no DOM. Which camera is featured, the room tiles (doors and windows merged with
   presence), the 24-hour strip's dots and alarm shading, and the battery rows. */
import { bad } from '../util.js';

const DAY = 24 * 3600e3;
const when = (s, now) => {
  if (!s || bad(s.state)) return null;
  const t = Date.parse(s.last_changed);
  return Number.isFinite(t) && now - t <= DAY ? t : null;
};

/* the camera whose person sensor most recently changed (a person matters most), else whose motion sensor did,
   else the first; -1 with no cameras. Events older than a day are ignored. */
export function featuredCamera(cams, states, now) {
  if (!cams || !cams.length) return -1;
  const best = (key) => {
    let i = -1, top = -Infinity;
    cams.forEach((c, k) => { const t = c && c[key] ? when((states || {})[c[key]], now) : null; if (t !== null && t > top) { top = t; i = k; } });
    return i;
  };
  const p = best('person'); if (p >= 0) return p;
  const m = best('motion'); return m >= 0 ? m : 0;
}

const key = (s) => String(s || '').trim().toLowerCase();

/* one tile per opening area that has sensors, carrying the presence room of the same name (case ignored);
   presence rooms with no matching area get their own tile with no sensors */
export function roomTiles(openings, presence) {
  const out = [], by = {};
  (openings || []).forEach((a) => {
    const sensors = ((a && a.sensors) || []).filter((s) => s && typeof s.entity === 'string' && s.entity.includes('.'));
    if (!sensors.length) return;
    const t = { name: a.area || '', sensors, presence: [], wording: '' };
    out.push(t); if (!by[key(t.name)]) by[key(t.name)] = t;
  });
  (presence || []).forEach((f) => ((f && f.rooms) || []).forEach((r) => {
    const ents = [].concat((r && r.entities) || []).filter((x) => typeof x === 'string' && x.includes('.'));
    if (!ents.length) return;
    const hit = by[key(r.name)];
    if (hit) { hit.presence = hit.presence.concat(ents); if (r.wording) hit.wording = r.wording; return; }
    const t = { name: r.name || '', sensors: [], presence: ents, wording: r.wording || '' };
    out.push(t); by[key(t.name)] = t;
  }));
  return out;
}

const RANK = (e) => (e.hi ? 5 : e.i === 'cam' ? 4 : e.i === 'bell' ? 3 : e.i === 'shield' ? 2 : 1);

/* dots for the strip: x from 0 (hours ago) to 100 (now); events within `gap` % of a dot's first event merge into it
   (measured from the first, so a steady run of events cannot chain into one dot) with a count; a dot is drawn at its first
   event, so drawn dots are always at least `gap` apart and never overlap. It shows the most important kind and opens the newest event */
export function stripMarks(events, now, hours, gap = 3) {
  const span = hours * 3600e3, list = (events || []).filter((e) => e && now - e.t <= span && e.t <= now).sort((a, b) => a.t - b.t);
  const out = [];
  list.forEach((e) => {
    const x = Math.max(0, Math.min(100, (100 * (e.t - (now - span))) / span)), last = out[out.length - 1];
    if (last && x - last.x0 < gap) {
      last.n++; last.xe = x; last.e = e.e; last.t = e.t; last.items.push(e);
      if (RANK(e) > RANK(last)) { last.i = e.i; last.hi = !!e.hi; }
      return;
    }
    out.push({ x, x0: x, xe: x, n: 1, i: e.i, hi: !!e.hi, e: e.e, t: e.t, items: [e] });
  });
  return out;
}

const ARMED = (s) => /^armed_/.test(s) || s === 'triggered' || s === 'pending';
const KNOWN = (s) => ARMED(s) || s === 'disarmed';

/* spans where the alarm was armed, as [from, to] percentages of the window. Before the first event the state
   is taken as the opposite of that event; with no events, the current state fills the strip. */
export function armBands(events, now, hours, current) {
  const span = hours * 3600e3, t0 = now - span;
  const ev = (events || []).filter((e) => e && KNOWN(e.s) && e.t >= t0 && e.t <= now).sort((a, b) => a.t - b.t);
  const pct = (t) => Math.max(0, Math.min(100, (100 * (t - t0)) / span));
  let on = ev.length ? !ARMED(ev[0].s) : ARMED(current), from = 0;
  const out = [];
  ev.forEach((e) => {
    const a = ARMED(e.s);
    if (a === on) return;
    if (on) out.push([from, pct(e.t)]); else from = pct(e.t);
    on = a;
  });
  if (on) out.push([from, 100]);
  return out.filter((b) => b[1] > b[0]);
}

/* the four lowest batteries with a level for their colour, how many more there are, and how many are low */
export function batteryRows(list, lowPct, max = 4) {
  const low = Number(lowPct) || 30;
  const ok = (list || []).filter((b) => b && Number.isFinite(b.v)).sort((a, b) => a.v - b.v);
  const lv = (v) => (v < 10 ? 'crit' : v < low ? 'low' : v < 50 ? 'warn' : 'ok');
  return { list: ok.slice(0, max).map((b) => Object.assign({}, b, { lv: lv(b.v) })), more: Math.max(0, ok.length - max), low: ok.filter((b) => b.v < low).length };
}
