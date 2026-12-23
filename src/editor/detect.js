/* Editor helpers: dotted-path get/set, validation (missing or wrong-domain entities) and auto-detect suggestions.
   Nothing here changes the config by itself: the editor applies suggestions only after the user accepts them. */
import { SECTIONS } from './schema.js';
import { THEMES } from '../theme/themes.js';
import { isHex } from '../theme/colour.js';

export const isEntId = (v) => typeof v === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(v);

export function getPath(obj, path) {
  return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function setPath(obj, path, val) {
  const ks = String(path).split('.');
  let o = obj;
  ks.forEach((k, i) => {
    if (i === ks.length - 1) {
      if (val === undefined || val === '' || val === null) { if (Array.isArray(o)) o[k] = null; else delete o[k]; }
      else o[k] = val;
      return;
    }
    if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    o = o[k];
  });
  return obj;
}

/* ---------- validation ---------- */
function checkValue(v, field, hass, where, out) {
  const vals = [].concat(v == null ? [] : v).filter((x) => typeof x === 'string' && x !== '');
  vals.forEach((id) => {
    if (!isEntId(id)) { out.push({ where, field: field.name, id, kind: 'format' }); return; }
    if (hass && hass.states && !hass.states[id]) { out.push({ where, field: field.name, id, kind: 'missing' }); return; }
    if (field.domains && !field.domains.includes(id.split('.')[0])) out.push({ where, field: field.name, id, kind: 'domain', domains: field.domains });
  });
}
function walkNode(node, obj, hass, where, out) {
  if (!obj || typeof obj !== 'object') return;
  (node.fields || []).forEach((f) => { if (f.selector && f.selector.entity) checkValue(getPath(obj, f.name), f, hass, where, out); });
  (node.lists || []).forEach((l) => {
    const arr = getPath(obj, l.key);
    if (Array.isArray(arr)) arr.forEach((item, i) => walkNode(l.item, item, hass, where.concat([l.key, i]), out));
  });
}
/* Returns [{ where: [section, ...path to the object], field, id, kind: missing | domain | format | theme | accent, domains }] */
export function validate(config, hass) {
  const out = [];
  SECTIONS.forEach((s) => {
    const obj = (config || {})[s.key];
    if (!obj) return;
    s.groups.forEach((g) => walkNode(g, obj, hass, [s.key], out));
  });
  /* theme: an unknown id or a bad accent never breaks the tablet (it falls back), but the editor says so */
  const g = (config && config.general) || {};
  if (g.theme != null && g.theme !== '' && !THEMES[g.theme]) out.push({ where: ['general'], field: 'theme', id: String(g.theme), kind: 'theme' });
  if (g.accent != null && g.accent !== '' && !isHex(String(g.accent))) out.push({ where: ['general'], field: 'accent', id: String(g.accent), kind: 'accent' });
  return out;
}

/* ---------- auto-detect ---------- */
function score(st, rule) {
  const a = st.attributes || {}, text = (st.entity_id + ' ' + (a.friendly_name || '')).toLowerCase().replace(/\s+/g, '_');
  let s = 0;
  if (rule.dc) { const dcs = [].concat(rule.dc); if (dcs.includes(a.device_class)) s += 2; else if (a.device_class) s -= 1; }
  if (rule.unit && rule.unit.includes(a.unit_of_measurement)) s += 1;
  if (rule.w) s += Math.min(2, rule.w.filter((w) => text.includes(w)).length);
  return s;
}
function candidates(hass, field) {
  return Object.keys(hass.states || {}).filter((id) => !field.domains || field.domains.includes(id.split('.')[0])).map((id) => hass.states[id]);
}
const used = (config) => new Set(JSON.stringify(config || {}).match(/[a-z_]+\.[a-z0-9_]+/g) || []);

/* Suggestions for one section: [{ kind: 'field' | 'items', path, field, value, items, why, strong, alts }] */
export function detect(sectionKey, config, hass) {
  const sec = SECTIONS.find((s) => s.key === sectionKey); if (!sec || !hass) return [];
  const obj = (config && config[sectionKey]) || {}, inUse = used(config), out = [];
  sec.groups.forEach((g) => {
    (g.fields || []).forEach((f) => {
      if (!f.d || !f.selector.entity) return;
      const cur = getPath(obj, f.name);
      if (cur !== undefined && cur !== '' && !(Array.isArray(cur) && !cur.length)) return;
      if (f.d.px) { /* Proxmox: known by its integration, not its name. Two hosts: a guess, so not ticked */
        const ids = proxmox(hass, f.d.px), host = reg(hass, getPath(obj, 'proxmox.updates') || '').device_id;
        if (host) ids.sort((a, b) => (reg(hass, b).device_id === host) - (reg(hass, a).device_id === host)); /* the host already chosen comes first */
        if (getPath(obj, f.when) === true && ids.length) out.push({ kind: 'field', path: f.name, field: f, value: ids[0], why: 'Proxmox', strong: ids.length === 1 && !inUse.has(ids[0]), alts: ids.slice(1, 3) });
        return;
      }
      const own = f.name.split('.').pop();
      const ranked = candidates(hass, f).map((st) => ({ id: st.entity_id, s: score(st, f.d) + (st.entity_id.split('.')[1].includes(own) ? 1 : 0) })).filter((x) => x.s >= 1 || (!f.d.dc && !f.d.w && !f.d.unit)).sort((a, b) => b.s - a.s);
      if (!ranked.length) return;
      if (f.multi) {
        const picks = ranked.filter((x) => x.s >= Math.max(2, ranked[0].s - 1)).slice(0, 8).map((x) => x.id).sort();
        if (picks.length) out.push({ kind: 'field', path: f.name, field: f, value: picks, why: whyOf(f.d), strong: false, alts: [] });
        return;
      }
      const top = ranked[0], second = ranked[1];
      const domainOnly = !f.d.dc && !f.d.w && !f.d.unit;
      const strong = domainOnly ? ranked.length === 1 : top.s >= 3 && (!second || second.s < top.s);
      out.push({ kind: 'field', path: f.name, field: f, value: top.id, why: whyOf(f.d, top.s), strong: strong && !inUse.has(top.id), alts: ranked.slice(1, 3).filter((x) => x.s === top.s || x.s >= top.s - 1).map((x) => x.id) });
    });
    (g.detectLists || []).forEach((dl) => {
      if (dl.mode !== 'multi') return;
      const cur = getPath(obj, dl.key);
      if (Array.isArray(cur) && cur.length) return;
      const ids = Object.keys(hass.states).filter((id) => id.startsWith(dl.domain + '.')).sort();
      if (ids.length) out.push({ kind: 'field', path: dl.key, field: (g.fields || []).find((f) => f.name === dl.key), value: ids, why: dl.domain, strong: true, alts: [] });
    });
    (g.lists || []).forEach((l) => { if (l.detect) { const s = listDetect(l, obj, hass, inUse); if (s) out.push(s); } });
  });
  /* house plan rooms with a temperature sensor and no humidity: its humidity sensor, by device, area or name (a guess: unticked) */
  if (sectionKey === 'home' && obj.house && Array.isArray(obj.house.floors)) {
    const hums = Object.keys(hass.states || {}).filter((id) => id.startsWith('sensor.') && (hass.states[id].attributes || {}).device_class === 'humidity' && !inUse.has(id)).sort();
    const hf = (sec.groups.flatMap((g) => g.lists || []).find((l) => l.key === 'house.floors') || { item: { lists: [{ item: { fields: [] } }] } }).item.lists[0].item.fields.find((f) => f.name === 'humidity');
    obj.house.floors.forEach((fl, i) => ((fl && fl.rooms) || []).forEach((r, k) => {
      if (!r || !isEntId(r.temperature) || r.humidity) return;
      const h = pairHumidity(hass, r.temperature, hums);
      if (h) out.push({ kind: 'field', path: `house.floors.${i}.rooms.${k}.humidity`, field: hf, value: h, why: 'humidity', strong: false, alts: [] });
    }));
  }
  return out;
}
function whyOf(d, sc) {
  const p = [];
  if (d.dc) p.push([].concat(d.dc).join(' / '));
  if (d.unit) p.push(d.unit.join(' / '));
  if (d.w) p.push('“' + d.w.slice(0, 2).join('”, “') + '”');
  if (sc !== undefined && sc < 3) p.push('weak');
  return p.join(' · ');
}
const fname = (st) => (st.attributes && st.attributes.friendly_name) || st.entity_id.split('.')[1].replace(/_/g, ' ');
/* two entities belong together: the same device (hass.entities, when Home Assistant gives it), else the second is named after the first */
const reg = (hass, id) => (hass.entities && hass.entities[id]) || {};
const objectId = (id) => id.split('.')[1];
function kin(hass, a, b) {
  const da = reg(hass, a).device_id, db = reg(hass, b).device_id;
  if (da && db) return da === db;
  return objectId(b).startsWith(objectId(a) + '_');
}
/* what = 'updates' or 'restart', from Proxmox Extended Sensors (proxmox_sensors) and Home Assistant's own integration (proxmoxve) */
function proxmox(hass, what) {
  const ids = Object.keys(hass.states || {}).sort(), dom = (id, d) => id.startsWith(d + '.');
  const ext = ids.filter((id) => reg(hass, id).platform === 'proxmox_sensors' && reg(hass, id).translation_key === (what === 'updates' ? 'node_updates' : 'node_reboot'));
  const own = ids.filter((id) => reg(hass, id).platform === 'proxmoxve'), upd = own.filter((id) => dom(id, 'update'));
  if (what === 'updates') return ext.concat(upd);
  const hosts = upd.map((id) => reg(hass, id).device_id).filter(Boolean); /* virtual machines have restart buttons too, on their own devices */
  return ext.concat(own.filter((id) => dom(id, 'button') && (hass.states[id].attributes || {}).device_class === 'restart' && hosts.includes(reg(hass, id).device_id)));
}
/* a room temperature sensor's humidity: same device, else same area, else the same name with "humidity" for "temperature" */
function pairHumidity(hass, temp, hums) {
  const r = reg(hass, temp);
  if (r.device_id) { const d = hums.find((h) => reg(hass, h).device_id === r.device_id); if (d) return d; }
  if (r.area_id) { const a = hums.filter((h) => reg(hass, h).area_id === r.area_id); if (a.length === 1) return a[0]; }
  const n = 'sensor.' + objectId(temp).replace('temperature', 'humidity');
  return hums.includes(n) ? n : '';
}
function listDetect(l, obj, hass, inUse) {
  const S = hass.states, ids = Object.keys(S).filter((id) => !inUse.has(id)).sort(), dc = (id) => (S[id].attributes || {}).device_class;
  const find = (prefix, word) => ids.find((x) => x.startsWith('binary_sensor.' + prefix) && x.includes(word));
  let items = [];
  if (l.detect === 'cameras') {
    items = ids.filter((id) => id.startsWith('camera.')).slice(0, 6).map((id) => {
      const o = id.split('.')[1], it = { name: fname(S[id]), camera: id }, m = find(o, 'motion'), p = find(o, 'person');
      if (m) it.motion = m; if (p) it.person = p; return it;
    });
  } else if (l.detect === 'openings') {
    const sens = ids.filter((id) => id.startsWith('binary_sensor.') && ['door', 'window', 'garage_door', 'opening'].includes(dc(id)));
    if (sens.length) items = [{ area: '', sensors: sens.map((id) => ({ name: fname(S[id]), label: fname(S[id]), entity: id })) }];
  } else if (l.detect === 'presence') {
    const sens = ids.filter((id) => id.startsWith('binary_sensor.') && ['occupancy', 'presence', 'motion'].includes(dc(id)));
    if (sens.length) items = [{ floor: '', rooms: sens.map((id) => ({ name: fname(S[id]), entities: [id], wording: dc(id) === 'motion' ? 'motion' : 'presence' })) }];
  } else if (l.detect === 'batteries') {
    items = ids.filter((id) => id.startsWith('sensor.') && dc(id) === 'battery').map((id) => ({ name: fname(S[id]), entity: id }));
  } else if (l.detect === 'thermostats') {
    /* the next scheduled change: sensors with "next" in their ID on the thermostat's device, else named after it */
    const nexts = ids.filter((id) => id.startsWith('sensor.') && id.includes('next'));
    items = ids.filter((id) => id.startsWith('climate.')).slice(0, 4).map((id) => {
      const it = { name: fname(S[id]), entity: id }, mine = nexts.filter((x) => kin(hass, id, x));
      const tm = mine.find((x) => dc(x) === 'timestamp'), tp = mine.find((x) => dc(x) === 'temperature' || /°/.test((S[x].attributes || {}).unit_of_measurement || ''));
      if (tm) it.next_time = tm; if (tp) it.next_temperature = tp; return it;
    });
  } else if (l.detect === 'rooms') {
    const hums = ids.filter((id) => id.startsWith('sensor.') && dc(id) === 'humidity');
    items = ids.filter((id) => id.startsWith('sensor.') && dc(id) === 'temperature' && !id.includes('next')).slice(0, 8).map((id) => {
      const it = { name: fname(S[id]), temperature: id }, h = pairHumidity(hass, id, hums); if (h) it.humidity = h; return it;
    });
  } else if (l.detect === 'bins' || l.detect === 'calendars') {
    const isBin = (id) => /bin|waste|collection|recycl|refuse|rubbish/.test(id + ' ' + fname(S[id]).toLowerCase());
    const cals = ids.filter((id) => id.startsWith('calendar.') && isBin(id) === (l.detect === 'bins')).slice(0, 8);
    items = cals.map((id) => {
      if (l.detect === 'calendars') return { name: fname(S[id]), entity: id };
      const w = (id + ' ' + fname(S[id]).toLowerCase()), colour = ['black', 'brown', 'green'].find((c) => w.includes(c));
      return Object.assign({ label: fname(S[id]), entity: id }, colour ? { colour } : {});
    });
  } else if (l.detect === 'connections') {
    /* the hubs a System page draws: the Zigbee2MQTT bridge, a Z-Wave controller's status, Home Assistant Cloud remote access */
    const zb = ids.find((id) => /^binary_sensor\..*_bridge_connection_state$/.test(id));
    const zw = ids.find((id) => /^sensor\..*_status$/.test(id) && /zwa|zwave|z_wave/.test(id) && S[id].state === 'ready');
    if (zb) items.push({ name: 'Zigbee', entity: zb, ok_state: 'on', ok_label: 'Online', kind: 'zigbee' });
    if (zw) items.push({ name: 'Z-Wave', entity: zw, ok_state: 'ready', ok_label: 'Ready', kind: 'zwave' });
    if (ids.includes('binary_sensor.remote_ui')) items.push({ name: 'Remote access', entity: 'binary_sensor.remote_ui', ok_state: 'on', ok_label: 'Connected', other_label: 'Offline', kind: 'remote' });
  } else if (l.detect === 'vacuums') {
    items = ids.filter((id) => id.startsWith('vacuum.')).slice(0, 4).map((id) => ({ name: fname(S[id]), entity: id }));
  }
  if (!items.length) return null;
  /* a list of room sensors is a guess at which temperature sensors are rooms: offered, but not ticked */
  return { kind: 'items', path: l.key, list: l, items, why: l.detect, strong: l.detect !== 'rooms', alts: [] };
}
