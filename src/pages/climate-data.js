/* Climate page: pure logic, no DOM. Dial range and angles, heating status from hvac_action, the next scheduled change,
   room trends, coldest and warmest, the window alert, the hourly forecast scale, and hourly values from history rows. */
import { t } from '../strings.js';
import { tidy, bad, hm, sameDay } from '../util.js';

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const A0 = 135, SWEEP = 270;

/* the dial's range: 12 to 28 °C unless both settings are numbers with min below max */
/* each side on its own: empty means its default; text, reversed or a range too wide to draw (over 60°) gives 12–28 */
export function dialRange(cfgMin, cfgMax) {
  const side = (v, d) => (v === '' || v == null ? d : num(v));
  const lo = side(cfgMin, 12), hi = side(cfgMax, 28);
  return lo != null && hi != null && lo < hi && hi - lo <= 60 ? { min: lo, max: hi } : { min: 12, max: 28 };
}
/* degrees clockwise from the +x axis: 135 at min (bottom left) round to 405 at max (bottom right) */
export function valueToAngle(v, min, max) {
  const f = Math.min(1, Math.max(0, (v - min) / (max - min)));
  return A0 + SWEEP * f;
}
/* the inverse, rounded to step; an angle in the 90° gap at the bottom snaps to the nearer end */
export function angleToValue(deg, min, max, step) {
  let a = ((deg % 360) + 360) % 360; /* 0..360 */
  if (a < A0) a += 360; /* 135..495 */
  let f;
  if (a <= A0 + SWEEP) f = (a - A0) / SWEEP;
  else f = a - (A0 + SWEEP) < (A0 + 360) - a ? 1 : 0; /* the gap: 405..495 */
  const st = step > 0 ? step : 0.5, v = min + f * (max - min);
  return Math.min(max, Math.max(min, Math.round(v / st) * st));
}

/* heating state from the thermostat's own report, never from comparing target and room (thermostats have a switching margin) */
export function statusOf(s) {
  if (!s || bad(s.state)) return { key: 'unavailable', word: '' };
  const a = (s.attributes || {}).hvac_action;
  if (a === 'heating' || a === 'preheating') return { key: 'heating', word: '' };
  if (a === 'idle') return { key: 'idle', word: '' };
  if (a === 'off' || (!a && s.state === 'off')) return { key: 'off', word: '' };
  return { key: 'other', word: tidy(a || s.state) };
}

const tempText = (v) => String(Math.round(v * 10) / 10);
/* the next scheduled change. time: a timestamp sensor, or a schedule helper (attributes.next_event); temp: a sensor.
   Hidden when there is no usable future time, or when the next temperature is the target already. */
export function nextChange({ time, temp, target, now, lang } = {}) {
  if (!time || bad(time.state)) return null;
  const raw = time.entity_id && time.entity_id.startsWith('schedule.') ? time.attributes.next_event
    : (time.attributes && time.attributes.next_event !== undefined && isNaN(Date.parse(time.state)) ? time.attributes.next_event : time.state);
  const ms = Date.parse(raw); if (!Number.isFinite(ms) || ms <= now) return null;
  const tv = temp && !bad(temp.state) ? num(temp.state) : null;
  if (tv != null && target != null && Math.abs(tv - target) < 0.05) return null;
  const at = new Date(ms), today = sameDay(at, new Date(now));
  let d = ''; if (!today) { try { d = at.toLocaleDateString(lang || 'en-GB', { weekday: 'short' }); } catch (e) { d = ''; } }
  const h = hm(at);
  const text = tv != null ? t(today ? 'next_temp_today' : 'next_temp_day', { t: tempText(tv), d, h }) : t(today ? 'next_time_today' : 'next_time_day', { d, h });
  return { at, temp: tv, text };
}
/* the soonest of [{ name, change }] (change from nextChange, or null) */
export function soonest(list) {
  return (list || []).filter((x) => x && x.change).sort((a, b) => a.change.at - b.change.at)[0] || null;
}

/* the change over the last hour: points [{ t (s), v }] sorted; ±0.3 dead band */
export function trendOf(points, nowS) {
  const p = (points || []).filter((x) => x && Number.isFinite(x.t)); if (!p.length) return null;
  const last = p[p.length - 1]; if (last.v == null) return null;
  let before = null; for (const x of p) { if (x.t <= nowS - 3600) before = x; }
  if (!before || before.v == null) return null;
  const d = last.v - before.v;
  return d >= 0.3 ? 'up' : d <= -0.3 ? 'down' : 'flat';
}

export function extremes(rows) {
  const ok = (rows || []).filter((r) => r && r.v != null).sort((a, b) => a.v - b.v);
  return ok.length >= 2 ? { cold: ok[0], warm: ok[ok.length - 1] } : null;
}
export function average(rows) {
  const ok = (rows || []).filter((r) => r && r.v != null);
  return ok.length ? ok.reduce((s, r) => s + r.v, 0) / ok.length : null;
}

/* open windows while heating: [{ id, name, state, last_changed }]; only 'on' is open */
export function windowAlert(windows, heating, now) {
  if (!heating) return null;
  const open = (windows || []).filter((w) => w && w.state === 'on');
  if (!open.length) return null;
  const f = open[0], since = Date.parse(f.last_changed);
  return { count: open.length, first: { id: f.id, name: f.name, since: Number.isFinite(since) ? since : null, mins: Number.isFinite(since) ? Math.max(0, Math.round((now - since) / 60000)) : null } };
}

/* a true-scale axis for the next 12 hours: at least 8 degrees, centred on the data, whole degrees */
export function hourScale(values) {
  const v = (values || []).filter((x) => x != null && Number.isFinite(x));
  if (!v.length) return { lo: 6, hi: 14 };
  let lo = Math.floor(Math.min(...v)), hi = Math.ceil(Math.max(...v));
  if (hi - lo < 8) { const mid = (lo + hi) / 2; lo = Math.floor(mid - 4); hi = lo + 8; }
  return { lo, hi };
}

/* history rows -> [{ t, a, st }] sorted. Accepts the compact (s, a, lu) and long (state, attributes, last_updated) shapes. */
function rowsOf(rows) {
  const out = [];
  (rows || []).forEach((e) => {
    const st = e.s !== undefined ? e.s : e.state, a = e.a || e.attributes || {};
    const tt = e.lu !== undefined ? e.lu : Date.parse(e.last_updated || e.last_changed) / 1000;
    if (Number.isFinite(tt)) out.push({ t: tt, a, st });
  });
  return out.sort((x, y) => x.t - y.t);
}
/* history rows -> [{ t, v }] of current_temperature, v null when unusable */
export function tempRows(rows) { return rowsOf(rows).map((r) => ({ t: r.t, v: bad(r.st) ? null : num(r.a.current_temperature) })); }

/* Time-weighted hourly averages of a step series. pts: [{ t, v }] sorted, v null when the reading is unusable.
   A value holds until the next row, so a steady temperature (no new rows) still fills its hours. */
export function hourlyAverages(pts, start, bins, now) {
  const out = [];
  for (let i = 0; i < bins; i++) {
    const a = start + i * 3600, b = Math.min(start + (i + 1) * 3600, now);
    let sum = 0, dur = 0;
    for (let j = 0; j < pts.length; j++) {
      if (pts[j].v == null) continue;
      const s = Math.max(pts[j].t, a), e = Math.min(j + 1 < pts.length ? pts[j + 1].t : now, b);
      if (e > s) { sum += pts[j].v * (e - s); dur += e - s; }
    }
    out.push(dur > 0 && dur >= Math.min(600, (b - a) * 0.5) ? sum / dur : null);
  }
  return out;
}
/* hourly averages of one attribute (current_temperature of a thermostat, temperature of a weather entity) */
export function attrHourly(rows, start, n, key, now) {
  return hourlyAverages(rowsOf(rows).map((r) => ({ t: r.t, v: bad(r.st) ? null : num(r.a[key]) })), start, n, now);
}
/* for each hour: was the thermostat heating at any point in it */
export function heatingHours(rows, start, n, now) {
  const r = rowsOf(rows), end = now === undefined ? start + n * 3600 : now, out = [];
  for (let i = 0; i < n; i++) {
    const a = start + i * 3600, b = Math.min(start + (i + 1) * 3600, end);
    let on = false;
    for (let j = 0; j < r.length && !on; j++) {
      const h = r[j].a.hvac_action === 'heating' || r[j].a.hvac_action === 'preheating';
      if (!h || bad(r[j].st)) continue;
      const s = Math.max(r[j].t, a), e = Math.min(j + 1 < r.length ? r[j + 1].t : end, b);
      if (e > s) on = true;
    }
    out.push(on);
  }
  return out;
}
