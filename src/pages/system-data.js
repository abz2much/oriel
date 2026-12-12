/* System page: pure logic, no DOM. How each watched thing is drawn, whether a connection is OK, host values running
   high, low batteries and unavailable entities, what "needs you", the headline, and where things sit round the tower. */
import { S, t } from '../strings.js';
import { bad } from '../util.js';

const KINDS = ['zigbee', 'zwave', 'remote', 'other'];
/** How a connection is drawn: an explicit kind wins; 'auto' (or anything unknown) guesses from the entity id. */
export function hubKind(entityId, kind) {
  if (KINDS.includes(kind)) return kind;
  const id = String(entityId || '').toLowerCase();
  if (/zigbee|z2m|zha/.test(id)) return 'zigbee';
  if (/zwave|z_wave|zwa/.test(id)) return 'zwave';
  if (/remote_ui|cloud|nabu/.test(id)) return 'remote';
  return 'other';
}

/** A connection is OK when its state is its ok_state (default on); unavailable or unknown is not reporting. */
export function connStatus(state, okState) {
  if (bad(state)) return { ok: false, reporting: false };
  const ok = okState !== undefined && okState !== null && okState !== '' ? String(okState) : 'on';
  return { ok: String(state) === ok, reporting: true };
}

const HIGH = { cpu: 85, memory: 90, disk: 90 };
/** Host values at or above today's red thresholds. */
export function hostHigh(v) {
  return Object.keys(HIGH).filter((k) => v && typeof v[k] === 'number' && !isNaN(v[k]) && v[k] >= HIGH[k]).map((k) => ({ key: k, v: v[k] }));
}

const num = (s) => { const v = parseFloat(s); return isNaN(v) ? null : v; };
const nice = (n) => String(n || '').replace(/\s*(battery( percentage)?|ms battery)$/i, '').replace(/\s+/g, ' ').trim() || n;
const SKIP = ['update', 'automation', 'script', 'scene'];
/** Battery sensors below pct, lowest first: [name, value, entity id]. */
export function lowBatteries(states, pct) {
  const low = [], lim = Number(pct) || 20;
  Object.keys(states || {}).forEach((k) => {
    const s = states[k]; if (!k.startsWith('sensor.') || !s.attributes || s.attributes.device_class !== 'battery') return;
    const v = num(s.state); if (v != null && v < lim) low.push([nice(s.attributes.friendly_name || k), v, k]);
  });
  return low.sort((a, b) => a[1] - b[1]);
}
/** Unavailable entities by domain: the total, the top 3 domains and "Other". Plain information only. */
export function unavailableRows(states, names) {
  const un = {};
  Object.keys(states || {}).forEach((k) => { const d = k.split('.')[0]; if (!SKIP.includes(d) && states[k].state === 'unavailable') un[d] = (un[d] || 0) + 1; });
  const top = Object.keys(un).sort((a, b) => un[b] - un[a]), rest = top.slice(3).reduce((a, k) => a + un[k], 0);
  const rows = top.slice(0, 3).map((k) => [(names && names[k]) || k.replace(/_/g, ' '), un[k]]); if (rest) rows.push([S.other, rest]);
  return { total: Object.keys(un).reduce((a, k) => a + un[k], 0), rows };
}

const HOST_WORD = () => ({ cpu: S.processor, memory: S.memory, disk: S.disk });
/** Everything that needs someone, one line each, in a fixed order. */
export function needs({ updates = 0, stale = false, conns = [], high = [], low = [], nova = null }) {
  const out = [];
  if (updates) out.push(t(updates > 1 ? 'n_updates_waiting' : 'one_update_waiting', { n: updates }));
  if (stale) out.push(S.backups_stale);
  conns.filter((c) => !c.ok).forEach((c) => out.push(t('sy_item_conn', { n: c.name, s: c.reporting ? String(c.other || S.offline).toLowerCase() : S.not_reporting_cap.toLowerCase() })));
  high.forEach((h) => out.push(t('sy_item_host', { what: HOST_WORD()[h.key] || h.key, v: Math.round(h.v) })));
  if (low.length === 1) out.push(t('sy_item_batt', { n: low[0][0], v: Math.round(low[0][1]) }));
  else if (low.length > 1) out.push(t('sy_item_batts', { n: low.length }));
  if (nova && nova.bad) out.push(S.sy_item_nova);
  return out;
}

/** The headline and the line under it: the first 3 items, then "+N more". */
export function headline(items, time) {
  if (!items.length) return { ok: true, head: S.all_good, sub: t('sy_checked', { t: time }) };
  const sub = items.slice(0, 3).join(' · ') + (items.length > 3 ? ' · ' + t('sy_more', { n: items.length - 3 }) : '');
  return { ok: false, head: items.length === 1 ? S.sy_needs_one : t('sy_needs_n', { n: items.length }), sub };
}

/* Places round the tower in the drawing's viewBox (0 0 570 600, tower centre 285,330), for 0 to 6 things. Names and
   pills sit under each point, so points keep clear of the tower, the side cards and each other. */
const TL = { x: 112, y: 142 }, TR = { x: 458, y: 142 }, ML = { x: 60, y: 330 }, MR = { x: 510, y: 330 };
const LL = { x: 60, y: 434 }, LR = { x: 510, y: 434 }, BL = { x: 150, y: 515 }, BR = { x: 420, y: 515 }, B = { x: 285, y: 515 };
const SLOTS = [[], [B], [TL, TR], [TL, TR, B], [TL, TR, LL, LR], [TL, TR, LL, LR, B], [TL, TR, ML, MR, BL, BR]];
export function slots(n) { return SLOTS[Math.max(0, Math.min(6, n | 0))].map((p) => ({ x: p.x, y: p.y })); }

/** Up to 6 things are drawn; with more, 5 are drawn and the sixth place is "+N more" holding the rest. */
export function layoutThings(things) {
  return things.length <= 6 ? { drawn: things.slice(), more: [] } : { drawn: things.slice(0, 5), more: things.slice(5) };
}
