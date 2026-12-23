/* The Energy page's pure logic: how power flows between solar, battery, grid and the house, and which devices used
   the most today. No DOM, no Home Assistant calls: the page passes values in. */

const T = 0.05; /* kW under this counts as nothing */
const pos = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

/* solar, house: kW (null when unknown); battery: kW, + charging; grid: kW, + importing.
   Returns each flow in kW, the spare solar going to the grid, and each source's share of the house's use (0..1; they add to 1 when every source is known). */
export function flowSplit({ solar, house, battery, grid }) {
  const s = pos(solar), h = pos(house), b = Number.isFinite(battery) ? battery : 0, g = Number.isFinite(grid) ? grid : 0;
  const s2h = Math.min(s, h);
  const s2b = Math.min(Math.max(s - s2h, 0), Math.max(b, 0));
  const s2g = g < 0 ? -g : 0;
  const b2h = b < 0 ? Math.min(-b, Math.max(h - s2h, 0)) : 0;
  const g2h = g > 0 ? Math.min(g, Math.max(h - s2h - b2h, 0)) : 0;
  const h2b = Math.max(b - s2b, 0); /* charging the battery from the grid, through the house's connection */
  const spare = Math.min(s2g, Math.max(s - s2h - s2b, 0)); /* the part of the export that is solar (a battery can export too) */
  const sup = s2h + b2h + g2h, all = Math.max(sup, h); /* a source with no sensor leaves part of the house unaccounted: that part has no share */
  const shares = all > T / 10 ? { solar: s2h / all, battery: b2h / all, grid: g2h / all } : { solar: 0, battery: 0, grid: 0 };
  return { s2h, s2b, s2g, spare, b2h, g2h, h2b, shares };
}

/* kW from a state object: W, kW or MW by its unit */
export function kwOf(s) {
  if (!s) return null; const v = parseFloat(s.state); if (!Number.isFinite(v)) return null;
  const u = (s.attributes || {}).unit_of_measurement;
  return u === 'kW' ? v : u === 'MW' ? v * 1000 : v / 1000;
}

/* the sum of the hourly "change" rows of one statistic from recorder/statistics_during_period, or null */
export function sumChanges(res, id) {
  const rows = res && res[id]; if (!Array.isArray(rows) || !rows.length) return null;
  return rows.reduce((a, r) => a + (Number.isFinite(r && r.change) ? r.change : 0), 0);
}

/* the devices from Home Assistant's Energy settings, biggest first.
   prefs: energy/get_prefs; kwhById: today's kWh per stat_consumption; hass: states, and entities/devices when the frontend has them.
   Left out: a device inside another (included_in_stat), and a device whose Home Assistant device also has a battery level sensor. */
export function rankConsumers(prefs, kwhById, hass, n = 3) {
  const list = (prefs && Array.isArray(prefs.device_consumption)) ? prefs.device_consumption : [];
  const states = (hass && hass.states) || {}, ents = (hass && hass.entities) || null, devs = (hass && hass.devices) || {};
  const devOf = (id) => (ents && id && ents[id] ? ents[id].device_id : null);
  const batteryDevs = new Set();
  if (ents) Object.keys(ents).forEach((id) => { const d = ents[id] && ents[id].device_id, s = states[id]; if (d && s && (s.attributes || {}).device_class === 'battery') batteryDevs.add(d); });
  const out = [];
  list.forEach((d) => {
    if (!d || !d.stat_consumption || d.included_in_stat) return;
    const dev = devOf(d.stat_consumption) || devOf(d.stat_rate);
    if (dev && batteryDevs.has(dev)) return;
    const dv = dev ? devs[dev] : null, fs = states[d.stat_consumption] || states[d.stat_rate];
    const name = d.name || (dv && (dv.name_by_user || dv.name)) || (fs && fs.attributes && fs.attributes.friendly_name) || d.stat_consumption;
    const k = kwhById ? kwhById[d.stat_consumption] : undefined;
    out.push({ name, kwh: Number.isFinite(k) ? k : null, kw: d.stat_rate ? kwOf(states[d.stat_rate]) : null, energy: d.stat_consumption, power: d.stat_rate || null });
  });
  const key = (x) => [x.kwh === null ? -Infinity : x.kwh, x.kw === null ? -Infinity : x.kw];
  out.sort((a, b) => { const A = key(a), B = key(b); return B[0] - A[0] || B[1] - A[1]; });
  return out.slice(0, n);
}

/* what the listed devices use together; null when none of them reports */
export function sumDevices(rows) {
  const add = (k) => { const v = rows.map((r) => r[k]).filter(Number.isFinite); return v.length ? +v.reduce((a, b) => a + b, 0).toFixed(3) : null; };
  return { kw: add('kw'), kwh: add('kwh') };
}
export function fmtPower(kw) {
  if (!Number.isFinite(kw)) return '–'; const w = Math.round(kw * 1000);
  return Math.abs(w) < 1000 ? `${w} W` : `${(w / 1000).toFixed(2)} kW`;
}
export function isHeatPump(row, hp) { return (!!hp.power && row.power === hp.power) || (!!hp.today && row.energy === hp.today); }
