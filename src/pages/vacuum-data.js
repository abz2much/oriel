/* The Vacuum page's pure logic: no DOM, no Home Assistant calls. `states` is shaped like hass.states.
   Checked by dev/vacuum-data.mjs. */
import { S, t } from '../strings.js';
import { tidy, bad } from '../util.js';

// state sensor values (Dreame) -> page state key and the line's wording key
export const VC_MAP = {
  charging_completed: ['docked', 'vs_charged'], charging: ['docked', 'vs_charging'], idle: ['idle', 'vs_idle'],
  sweeping: ['cleaning', 'vs_sweeping'], sweeping_and_mopping: ['cleaning', 'vs_sweep_mop'], mopping: ['cleaning', 'vs_mopping'],
  returning: ['returning', 'vs_returning_line'], returning_to_wash: ['towash', 'vs_to_wash_line'], washing: ['washing', 'vs_washing'],
  clean_add_water: ['filling', 'vs_filling'], drying: ['drying', 'vs_drying'], auto_emptying: ['emptying', 'vs_emptying'],
  waiting_for_task: ['waiting', 'vs_waiting'], washing_paused: ['paused', 'paused'], paused: ['paused', 'paused'], error: ['error', 'vs_error'],
};
export const VC_FALL = { docked: 'docked', cleaning: 'cleaning', returning: 'returning', paused: 'paused', idle: 'idle', error: 'error' };
export const MODE = { sweeping: 'mode_sweep', mopping: 'mode_mop', sweeping_and_mopping: 'mode_sweep_mop', mopping_after_sweeping: 'mode_sweep_then_mop' };
export const PARTS = ['clean_water', 'dirty_water', 'dust_bag', 'detergent', 'mop_pad', 'other'];

const TITLE = { docked: 'vl_docked', idle: 'vl_idle', waiting: 'vl_waiting', cleaning: 'vl_cleaning', returning: 'vl_returning', towash: 'vl_towash',
  washing: 'vl_washing', filling: 'vl_filling', drying: 'vl_drying', emptying: 'vl_emptying', paused: 'vl_paused', error: 'vl_error' };
const STATION = new Set(['towash', 'washing', 'filling', 'drying', 'emptying']);
const ON_DOCK_RAW = new Set(['charging', 'charging_completed', 'washing', 'drying', 'clean_add_water', 'auto_emptying']);
const num = (s) => { if (!s || bad(s.state)) return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };
const unitOf = (s) => (s && s.attributes && s.attributes.unit_of_measurement) || '';

/* hours from a value in its unit; null for a unit we do not know */
function toHours(v, unit) {
  const u = String(unit || 'h').toLowerCase();
  if (u === 'h') return v; if (u === 'd') return v * 24; if (u === 'min') return v / 60; if (u === 's') return v / 3600;
  return null;
}

/** Time left as words: minutes under 1 h, hours under 48 h, days up to 60, then months (30-day). */
export function fmtLeft(v, unit) {
  const h = toHours(v, unit);
  if (h === null) return `${v} ${unit}`;
  if (h < 1) return t('n_min', { n: Math.round(h * 60) });
  if (h < 48) return t('n_h', { n: Math.round(h) });
  const d = h / 24;
  if (d <= 60) return t(Math.round(d) === 1 ? 'n_day' : 'n_days', { n: Math.round(d) });
  return t('about_n_months', { n: Math.round(d / 30) });
}

/** Consumables sorted by time left (soonest first), then those with only a percent (lowest first). */
export function careItems(cons, states, th) {
  const out = [];
  (cons || []).forEach((x) => {
    if (!x) return;
    const pct = num(states[x.percent]), ts = states[x.hours_left], tv = num(ts);
    const hrs = tv === null ? null : toHours(tv, unitOf(ts) || 'h');
    if (pct === null && tv === null) return;
    const level = pct !== null && pct < th.low_pct ? 'bad' : (pct !== null && pct < th.warn_pct) || (hrs !== null && hrs < 48) ? 'warn' : 'ok';
    out.push({ name: x.name || '', pct, left: tv !== null ? fmtLeft(tv, unitOf(ts) || 'h') : Math.round(pct) + '%', level, hrs, ids: { percent: x.percent, hours_left: x.hours_left } });
  });
  return out.sort((a, b) => (a.hrs === null) - (b.hrs === null) || (a.hrs !== null ? a.hrs - b.hrs : a.pct - b.pct))
    .map((x, i) => Object.assign(x, { sortKey: i }));
}

/** The robot's phase from the vacuum entity, the state sensor and the run progress. */
export function phaseOf(vs, raw, progress) {
  let key = 'idle', line = '';
  if (!bad(raw) && VC_MAP[raw]) { key = VC_MAP[raw][0]; line = VC_MAP[raw][1]; } else if (!bad(vs) && VC_FALL[vs]) key = VC_FALL[vs];
  const station = STATION.has(key);
  const onDock = vs === 'docked' || (!bad(raw) && ON_DOCK_RAW.has(raw)) || (station && key !== 'towash' && (vs === 'docked' || bad(vs) || vs === undefined));
  const run = key === 'cleaning' || key === 'returning' || key === 'paused' || (station && progress !== null && progress !== undefined);
  return { key, line, onDock, run, station, cleaningNow: key === 'cleaning' };
}

/** Title and the line under it; the line never repeats the title. extras: { mode, rooms } */
export function heroText(ph, raw, extras) {
  const x = extras || {};
  if (ph.key === 'cleaning') {
    const parts = []; if (x.mode) parts.push(x.mode); if (x.rooms) parts.push(t(x.rooms === 1 ? 'room_1' : 'rooms_n', { n: x.rooms }));
    return { title: S.vl_cleaning, line: parts.join(' · ') };
  }
  if (ph.station && ph.run) return { title: S.vl_cleaning, line: S[ph.line] || '' };
  if (ph.station && ph.onDock) return { title: S.vl_docked, line: S[ph.line] || '' };
  const title = S[TITLE[ph.key]] || S.vl_idle;
  let line = ph.line && S[ph.line] ? S[ph.line] : '';
  const w = (s) => String(s).toLowerCase().split(' ')[0];
  if (line && (line === title || w(line) === w(title))) line = '';
  return { title, line };
}

/** One station sensor's text and whether it needs attention. Unknown and unavailable are neutral. */
export function stationState(x, s) {
  if (s === undefined || s === null || s === '' || bad(s)) return { text: '–', bad: false };
  const ok = x && x.ok_state !== undefined && x.ok_state !== '' ? String(x.ok_state) : 'installed';
  if (s === ok) return { text: (x && x.ok_label) || tidy(s), bad: false };
  if (s === 'not_installed' || s === 'missing') return { text: S.missing, bad: true };
  return { text: tidy(s), bad: true };
}

/** Which part of the drawing a station sensor belongs to: its `part`, else a guess from the entity id. */
export function stationPart(x) {
  if (x && PARTS.includes(x.part)) return x.part;
  const id = String((x && x.entity) || '');
  for (const p of ['clean_water', 'dirty_water', 'dust_bag', 'detergent', 'mop_pad']) if (id.includes(p)) return p;
  return 'other';
}

function nextAt(at, weekdays, now) {
  if (!at || !/^\d{1,2}:\d{2}/.test(at)) return null;
  const [h, m] = at.split(':').map(Number), days = (weekdays || []).map(Number).filter((d) => d >= 0 && d <= 6);
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m, 0);
    if (d > now && (!days.length || days.includes(d.getDay()))) return d;
  }
  return null;
}

/** The soonest next run over the enabled schedule entries; `off` only when every known automation is off.
    triggers: { automationId: { at, weekdays } } from the automation's own config, when it could be read. */
export function nextRun(entries, states, now, triggers) {
  let when = null, known = 0, offN = 0;
  (entries || []).forEach((x) => {
    if (!x || !x.automation) return;
    const a = states[x.automation]; if (!a) return;
    known++; if (a.state === 'off') { offN++; return; }
    if (a.state !== 'on') return;
    const tr = (triggers && triggers[x.automation]) || x;
    const d = nextAt(tr.at, tr.weekdays, now);
    if (d && (!when || d < when)) when = d;
  });
  return { when, off: known > 0 && offN === known };
}

/** Which of Sweep and Sweep + mop the mode select offers, and which one it is set to. */
export function modeChoices(sel) {
  const o = (sel && sel.attributes && sel.attributes.options) || [];
  const sweep = o.includes('sweeping'), mop = o.includes('sweeping_and_mopping');
  const v = sel && sel.state;
  return { sweep, mop, current: v === 'sweeping' && sweep ? 'sweep' : v === 'sweeping_and_mopping' && mop ? 'mop' : null };
}

/** Every room on the map camera, custom name first, in the robot's order. */
export function roomsOf(cam) {
  const rooms = (cam && cam.attributes && cam.attributes.rooms) || {};
  return Object.keys(rooms).filter((k) => rooms[k]).map((k) => ({ id: +k, name: String(rooms[k].custom_name || rooms[k].name || t('room_n', { n: k })), order: Number.isFinite(rooms[k].order) ? rooms[k].order : 99 }))
    .sort((a, b) => a.order - b.order || a.id - b.id);
}

/** Picked room ids in the order the robot will clean them (its own room order). */
export function roomOrder(ids, rooms) {
  const pos = new Map(rooms.map((r, i) => [r.id, i]));
  return ids.slice().sort((a, b) => (pos.has(a) ? pos.get(a) : 999) - (pos.has(b) ? pos.get(b) : 999) || a - b);
}
