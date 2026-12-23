/* Dev harness for the visual editor, with the stand-in ha-form. Checks:
   1. a config passes through unchanged when only one field is edited (no data lost or reshaped);
   2. list add / move / remove; 3. warnings for missing and wrong-domain entities; 4. auto-detect applies only on Apply;
   5. house example; 6. theme dropdown, accent colour and their warnings, and the card switching theme on a new config.
   Usage: node dev/editor.mjs [config.json]   Screenshots go to dev/out/editor-*.png */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates } from './mock.mjs';
import { ED } from '../src/strings.js';
import { detect } from '../src/editor/detect.js';
import { SECTIONS } from '../src/editor/schema.js';

const cfgFile = process.argv[2] || 'dev/configs/full.json';
const input = Object.assign({ type: 'custom:oriel-shell' }, JSON.parse(fs.readFileSync(cfgFile, 'utf8')));
fs.mkdirSync('dev/out', { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 760, height: 1100 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setContent('<!doctype html><html><head></head><body style="margin:0;padding:16px;background:#fafafa"><div id="host"></div></body></html>');
await p.addScriptTag({ content: fs.readFileSync('dev/fake-ha-form.js', 'utf8') });
await p.addScriptTag({ content: fs.readFileSync(process.env.BUNDLE || 'dist/oriel.js', 'utf8'), type: 'module' });
await p.waitForFunction(() => customElements.get('oriel-shell-editor'));
await p.evaluate(({ cfg, st }) => {
  const ed = document.createElement('oriel-shell-editor');
  window.__out = [];
  ed.addEventListener('config-changed', (e) => { window.__out.push(e.detail.config); ed.setConfig(e.detail.config); });
  ed.setConfig(cfg);
  ed.hass = { states: st, services: {}, locale: { language: 'en-GB' }, config: {} };
  document.getElementById('host').appendChild(ed); window.__ed = ed;
}, { cfg: input, st: mkStates() });
await p.waitForTimeout(400);
const R = (fn, arg) => p.evaluate(fn, arg);
const results = [];
const check = (name, ok, extra) => { results.push([ok ? 'PASS' : 'FAIL', name, extra || '']); };

// 1. round trip: change the weather label only
await R(() => { const sr = window.__ed.shadowRoot, i = sr.querySelector('ha-form input[data-name="weather_label"]'); i.value = 'Garden'; i.dispatchEvent(new Event('change')); });
let out = await R(() => window.__out[window.__out.length - 1]);
const expect = JSON.parse(JSON.stringify(input)); expect.general = Object.assign({}, expect.general, { weather_label: 'Garden' });
const norm = (o) => JSON.stringify(o, Object.keys(JSON.parse(JSON.stringify(o))).sort());
const deepSort = (o) => (Array.isArray(o) ? o.map(deepSort) : o && typeof o === 'object' ? Object.keys(o).sort().reduce((a, k) => { a[k] = deepSort(o[k]); return a; }, {}) : o);
check('round trip: only the edited field changes', JSON.stringify(deepSort(out)) === JSON.stringify(deepSort(expect)));
void norm;
await p.screenshot({ path: (process.env.OUT || 'dev/out') + '/editor-general.png', fullPage: true });

// 2. lists: open Home > Room panel, add a light, move it up, remove it
const clickText = (sel, text) => R(({ sel, text }) => { const n = [...window.__ed.shadowRoot.querySelectorAll(sel)].find((x) => x.textContent.trim().includes(text)); if (n) n.click(); return !!n; }, { sel, text });
await clickText('.tg', 'Home'); await p.waitForTimeout(100);
await clickText('.tabs button', 'Room panel'); await p.waitForTimeout(100);
const before = (await R(() => window.__out[window.__out.length - 1])).home.room_panel.lights.length;
await clickText('.add', 'Add light'); await p.waitForTimeout(100);
await R(() => { const sr = window.__ed.shadowRoot, forms = [...sr.querySelectorAll('.ibody ha-form')], f = forms[forms.length - 1]; const i = f.querySelector('input[data-name="entity"]'); i.value = 'light.does_not_exist'; i.dispatchEvent(new Event('change')); const n = f.querySelector('input[data-name="name"]'); n.value = 'Test'; n.dispatchEvent(new Event('change')); });
await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('list: add item', out.home.room_panel.lights.length === before + 1 && out.home.room_panel.lights[before].name === 'Test');
const warn = await R(() => window.__ed.shadowRoot.querySelector('.warn').textContent);
check('warning shown for a missing entity', /warning/.test(warn), warn.trim().slice(0, 60));
await p.screenshot({ path: (process.env.OUT || 'dev/out') + '/editor-lists.png', fullPage: true });
await R(() => { const cards = [...window.__ed.shadowRoot.querySelectorAll('.item')].filter((c) => c.dataset.where.startsWith('home.room_panel.lights')); cards[cards.length - 1].querySelector('.up').click(); });
await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('list: move up', out.home.room_panel.lights[before - 1].name === 'Test');
await R(() => { const cards = [...window.__ed.shadowRoot.querySelectorAll('.item')].filter((c) => c.dataset.where.startsWith('home.room_panel.lights')); cards.find((c) => c.querySelector('.lbl').textContent.includes('Test')).querySelector('.del').click(); });
await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('list: remove', out.home.room_panel.lights.length === before && !out.home.room_panel.lights.some((l) => l.name === 'Test'));

// 3. wrong domain warning: put a sensor in heating
await R(() => { const cards = [...window.__ed.shadowRoot.querySelectorAll('.item')].filter((c) => c.dataset.where.startsWith('home.room_panel.heating')); cards[0].querySelector('.lbl').click(); });
await p.waitForTimeout(100);
await R(() => { const sr = window.__ed.shadowRoot, f = sr.querySelector('.item[data-where="home.room_panel.heating.0"] ha-form'); const i = f.querySelector('input[data-name="entity"]'); i.value = 'sensor.kitchen_temperature'; i.dispatchEvent(new Event('change')); });
await p.waitForTimeout(100);
const note = await R(() => { const n = window.__ed.shadowRoot.querySelector('.item[data-where="home.room_panel.heating.0"] .notes'); return n ? n.textContent : ''; });
check('wrong-domain note on the item', /wrong type/.test(note), note.slice(0, 80));

// 4. auto-detect on an empty config: nothing applied until Apply
await R(() => { window.__out = []; window.__ed.setConfig({ type: 'custom:oriel-shell' }); });
await p.waitForTimeout(100);
await clickText('.tg', 'Energy'); await p.waitForTimeout(100);
await R(() => [...window.__ed.shadowRoot.querySelectorAll('.sec')].find((s) => s.textContent.includes('Energy')).querySelector('.ad').click());
await p.waitForTimeout(150);
const rows = await R(() => window.__ed.shadowRoot.querySelectorAll('.dlg .row').length);
const emittedBefore = await R(() => window.__out.length);
check('auto-detect lists suggestions without applying them', rows > 0 && emittedBefore === 0, rows + ' suggestions');
await p.screenshot({ path: (process.env.OUT || 'dev/out') + '/editor-detect.png', fullPage: true });
await R(() => window.__ed.shadowRoot.querySelector('.dlg .ok').click());
await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('auto-detect applies on Apply', !!(out && out.energy && out.energy.solar_power === 'sensor.solar_power'), out && out.energy ? Object.keys(out.energy).join(',') : 'none');

// 5. house example button
await clickText('.tg', 'Home'); await p.waitForTimeout(100);
await clickText('.tabs button', 'House'); await p.waitForTimeout(100);
await clickText('.acts button', 'Start from example'); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('house: start from example', !!(out.home && out.home.house && out.home.house.floors.length === 2));
await p.screenshot({ path: (process.env.OUT || 'dev/out') + '/editor-house.png', fullPage: true });
check('house: the example gives every room a type', out.home.house.floors.every((f) => f.rooms.every((r) => typeof r.type === 'string' && r.type)), JSON.stringify(out.home.house.floors.map((f) => f.rooms.map((r) => r.type))));
const HS = (names) => R((names) => { const sr = window.__ed.shadowRoot, o = {};
  names.forEach((n) => { const e = sr.querySelector(`ha-form [data-name="${n}"]`); o[n] = !e ? null : { tag: e.tagName, opts: e.tagName === 'SELECT' ? [...e.options].map((x) => x.value).filter(Boolean) : null, label: e.parentNode.firstChild.textContent }; }); return o; }, names);
const want = { 'house.view': ['front', 'back'], 'house.walls.left': ['wall', 'party'], 'house.walls.right': ['wall', 'party'], 'house.solar_panels': ['auto', 'back', 'front', 'none'], 'house.plot.driveway': ['none', 'left', 'right'], 'house.kit.side': ['back', 'front', 'left', 'right'] };
const nums = ['house.plot.back_garden', 'house.plot.front_garden', 'house.kit.at'];
const hf = await HS(Object.keys(want).concat(nums));
check('house: dropdowns for view, side walls, panels, driveway and kit side, with the right choices', Object.entries(want).every(([n, o]) => hf[n] && hf[n].tag === 'SELECT' && JSON.stringify(hf[n].opts) === JSON.stringify(o)), JSON.stringify(hf));
for (const [v, want] of [[true, 'back'], [false, 'none']]) {
  const cfg = await R(() => JSON.parse(JSON.stringify(window.__out[window.__out.length - 1])));
  cfg.home.house.solar_panels = v;
  await R((c) => { window.__ed.setConfig(c); }, cfg); await p.waitForTimeout(150);
  const shown = await R(() => { const e = window.__ed.shadowRoot.querySelector('ha-form select[data-name="house.solar_panels"]'); return e ? e.value : null; });
  check(`house: an older solar_panels: ${v} shows as "${want}" in the dropdown`, shown === want, shown);
}
check('house: no Scale field (the drawing always fits the card)', !(await R(() => !!window.__ed.shadowRoot.querySelector('ha-form [data-name="house.scale"]'))));
check('house: number boxes for the gardens and the kit position', nums.every((n) => hf[n] && hf[n].tag === 'INPUT'), JSON.stringify(nums.map((n) => hf[n])));
check('house: every new field has its own label (no fallback words)', Object.keys(hf).every((n) => hf[n] && hf[n].label === ED['home.' + n]), JSON.stringify(Object.keys(hf).map((n) => [n, hf[n] && hf[n].label])));
await R(() => window.__ed.shadowRoot.querySelector('.item[data-where="home.house.floors.0"] .lbl').click()); await p.waitForTimeout(100);
await R(() => window.__ed.shadowRoot.querySelector('.item[data-where="home.house.floors.0.rooms.0"] .lbl').click()); await p.waitForTimeout(100);
const rt = await R(() => { const e = window.__ed.shadowRoot.querySelector('.item[data-where="home.house.floors.0.rooms.0"] ha-form select[data-name="type"]'); return e ? { opts: [...e.options].map((x) => x.value).filter(Boolean), names: [...e.options].map((x) => x.textContent).filter(Boolean), label: e.parentNode.firstChild.textContent } : null; });
check('house: each room has a Room type dropdown with the 13 types, shown in words', !!rt && rt.opts.length === 13 && rt.opts.includes('kitchen') && rt.names.includes('Living room') && rt.label === ED['home.house.floors.rooms.type'], JSON.stringify(rt));
const added = await clickText('.add', ED['add.home.house.openings'] || '@@'); await p.waitForTimeout(150);
const op = await R(() => { const f = window.__ed.shadowRoot.querySelector('.item[data-where="home.house.openings.0"] ha-form'); return f ? [...f.querySelectorAll('[data-name]')].map((e) => [e.dataset.name, e.parentNode.firstChild.textContent]) : null; });
check('house: an Openings list with floor, side, from, to and type, all labelled', added && !!op && JSON.stringify(op.map((x) => x[0])) === JSON.stringify(['floor', 'side', 'from', 'to', 'type']) && op.every(([n, l]) => l === ED['home.house.openings.' + n]), JSON.stringify(op));

// 5a. more floors (issue #49): five floors, the below-ground tick, the show-basement switch only with a basement
const q1 = (sel) => R((sel) => !!window.__ed.shadowRoot.querySelector(sel), sel);
const BG = '.item[data-where="home.house.floors.0"] ha-form input[data-name="below_ground"]', SB = 'ha-form [data-name="house.show_basement"]';
const tick = (on) => R(({ sel, on }) => { const i = window.__ed.shadowRoot.querySelector(sel); if (!i) return; i.checked = on; i.dispatchEvent(new Event('change')); }, { sel: BG, on }).then(() => p.waitForTimeout(150));
const hasBG = await R(() => [0, 1].every((n) => !!window.__ed.shadowRoot.querySelector(`.item[data-where="home.house.floors.${n}"]`)) && !!window.__ed.shadowRoot.querySelector('.item[data-where="home.house.floors.0"] ha-form [data-name="below_ground"]'));
const bgItem = SECTIONS.find((x) => x.key === 'home').groups.flatMap((g) => g.lists || []).find((l) => l.key === 'house.floors').item.fields.map((f) => f.name);
check('editor: below ground tick on floors', hasBG && bgItem.includes('below_ground'), JSON.stringify(bgItem));
check('editor: show basement hidden without a basement', !(await q1(SB)));
const keeps = await R(() => { const sr = window.__ed.shadowRoot, f = sr.querySelector('.item[data-where="home.house.floors.0"] ha-form'), i = f && f.querySelector('input[data-name="name"]');
  if (!i) return null; f.__mark = 1; i.value = 'Ground floor 2'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change'));
  const g = sr.querySelector('.item[data-where="home.house.floors.0"] ha-form'); return !!g && g.__mark === 1; });
check('editor: typing the first floor name keeps the form (no redraw)', keeps === true, String(keeps));
await tick(true);
out = await R(() => window.__out[window.__out.length - 1]);
check('editor: show basement appears with a basement', (await q1(SB)) && out.home.house.floors[0].below_ground === true && !('show_basement' in out.home.house), JSON.stringify({ bg: out.home.house.floors[0].below_ground, sb: out.home.house.show_basement }));
const onNow = await R(() => ['house.show_basement', 'house.roof'].map((n) => { const e = window.__ed.shadowRoot.querySelector(`ha-form input[data-name="${n}"]`); return e ? e.checked : null; }));
check('editor: unset switches that default on show as on (show basement, roof)', onNow[0] === true && onNow[1] === true, JSON.stringify(onNow));
await R(() => { const i = window.__ed.shadowRoot.querySelector('ha-form input[data-name="house.mirror"]'); i.checked = true; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(150);
out = await R(() => window.__out[window.__out.length - 1]);
check('editor: changing another switch does not write those defaults', out.home.house.mirror === true && !('roof' in out.home.house) && !('show_basement' in out.home.house), JSON.stringify(out.home.house));
const units = SECTIONS.find((x) => x.key === 'home').groups.flatMap((g) => (g.fields || []).concat((g.lists || []).flatMap((l) => l.item.fields.concat((l.item.lists || []).flatMap((m) => m.item.fields)))));
const capped = units.filter((f) => ['rect.0', 'rect.1', 'rect.2', 'rect.3', 'house.kit.at', 'from', 'to'].includes(f.name) && f.selector.number.max !== undefined).map((f) => f.name);
check('editor: plan sizes and positions have no top limit (any units)', capped.length === 0, JSON.stringify(capped));
const lb = await R(({ bg, sb }) => { const sr = window.__ed.shadowRoot, l = (s) => { const e = sr.querySelector(s); return e ? e.parentNode.firstChild.textContent : null; }; return [l(bg), l(sb)]; }, { bg: BG, sb: SB });
await tick(false);
check('editor: show basement goes again', !(await q1(SB)));
const opF = SECTIONS.find((x) => x.key === 'home').groups.flatMap((g) => g.lists || []).find((l) => l.key === 'house.openings').item.fields.find((f) => f.name === 'floor').selector.number;
check('editor: openings floor runs -1 to 4', opF.min === -1 && opF.max === 4, JSON.stringify(opF));
const want5 = { 'home.house.floors': 'Floors (up to 5, bottom first)', 'home.house.floors.below_ground': 'Below ground (basement)',
  'help.home.house.floors.below_ground': 'Only on the first floor in the list: it becomes the basement, drawn below the ground floor. A house with a basement is drawn without its garden and driveway.',
  'home.house.show_basement': 'Show basement in the house drawing', 'help.home.house.show_basement': 'Only changes the drawing on Home. Climate still lists basement rooms.',
  'home.house.openings.floor': 'Floor (-1: basement, 0: ground, 1: first, up to 4)' };
check('editor: labels', Object.entries(want5).every(([k, v]) => ED[k] === v) && lb[0] === want5['home.house.floors.below_ground'] && lb[1] === want5['home.house.show_basement'], JSON.stringify(lb));
for (let n = 0; n < 3; n++) { await clickText('.add', ED['add.home.house.floors']); await p.waitForTimeout(120); }
out = await R(() => window.__out[window.__out.length - 1]);
const addOff = await R((t) => { const b = [...window.__ed.shadowRoot.querySelectorAll('.add')].find((x) => x.textContent.includes(t)); return b ? b.disabled : null; }, ED['add.home.house.floors']);
check('editor: floors list allows five', out.home.house.floors.length === 5 && addOff === true, JSON.stringify({ n: out.home.house.floors.length, addOff }));
await R(() => { const b = window.__ed.shadowRoot.querySelector('.item[data-where="home.house.floors.4"] .lbl'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); }); await p.waitForTimeout(120);
const emptyNote = await R((t) => { const sr = window.__ed.shadowRoot, has = (n) => [...sr.querySelectorAll(`.item[data-where="home.house.floors.${n}"] > .ibody > .hint`)].some((h) => h.textContent === t); return [has(4), has(0)]; }, ED.floor_empty || '@@');
check('editor: a floor with no rooms says it is not drawn; a floor with rooms does not', emptyNote[0] === true && emptyNote[1] === false && ED.floor_empty === 'No rooms yet, so this floor is not drawn. Add a room to show it.', JSON.stringify(emptyNote));

// 5b. Climate and Family: summaries, auto-detect (accept only), wrong-type and missing warnings, the second-list note
await R(() => { window.__out = []; window.__ed.setConfig({ type: 'custom:oriel-shell' }); }); await p.waitForTimeout(100);
const sums = await R(() => [...window.__ed.shadowRoot.querySelectorAll('.sec')].filter((x) => /Climate|Household/.test(x.querySelector('.tt b').textContent)).map((x) => x.querySelector('.tt small').textContent));
check('climate and family: "not set up · page hidden" while empty', sums.length === 2 && sums.every((x) => /Not set up.*page hidden/.test(x)), sums.join(' | '));
await clickText('.tg', 'Household'); await p.waitForTimeout(100);
const todoHelp = await R(() => window.__ed.shadowRoot.textContent);
check('family: editor says the to-do card needs a second list', /Needs a second to-do list/.test(todoHelp));
await R(() => [...window.__ed.shadowRoot.querySelectorAll('.sec')].find((s) => s.querySelector('.tt b').textContent === 'Household').querySelector('.ad').click()); await p.waitForTimeout(150);
const fRows = await R(() => [...window.__ed.shadowRoot.querySelectorAll('.dlg .row')].map((r) => r.textContent));
const fBefore = await R(() => window.__out.length);
check('family auto-detect offers lists, calendars and bins; nothing applied yet', fRows.length >= 3 && fBefore === 0 && fRows.some((r) => /Black bin/.test(r) || /bins/.test(r)), fRows.length + ' rows');
await R(() => window.__ed.shadowRoot.querySelector('.dlg .ok').click()); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
const fam = (out && out.family) || {};
check('family auto-detect applies on Apply (bins get a colour and stay out of calendars; weak guesses stay unticked)', !!(fam.bins && fam.bins.some((b) => b.colour === 'black') && fam.calendars && !fam.calendars.some((c) => /bin_/.test(c.entity))), JSON.stringify(Object.keys(fam)));
// 5c. Climate settings for the dials (Climate page redesign): next change, dial range, room humidity; auto-detect by device or name
{
  const climateSec = SECTIONS.find((x) => x.key === 'climate'), th = climateSec.groups.find((g) => g.key === 'thermostats');
  const thItem = th.lists[0].item.fields.map((f) => f.name), thFields = th.fields.map((f) => f.name);
  const roomItem = climateSec.groups.find((g) => g.key === 'rooms').lists[0].item.fields.map((f) => f.name);
  const houseRooms = SECTIONS.find((x) => x.key === 'home').groups.flatMap((g) => g.lists || []).find((l) => l.key === 'house.floors').item.lists[0].item.fields.map((f) => f.name);
  check('climate: thermostats have next_time and next_temperature', thItem.includes('next_time') && thItem.includes('next_temperature'), thItem);
  check('climate: dial_min and dial_max fields', thFields.includes('dial_min') && thFields.includes('dial_max'), thFields);
  check('climate: rooms and house plan rooms have humidity', roomItem.includes('humidity') && houseRooms.includes('humidity'), [roomItem, houseRooms]);
  check('climate: the new fields have labels', ['climate.thermostats.next_time', 'climate.thermostats.next_temperature', 'climate.dial_min', 'climate.dial_max', 'climate.rooms.humidity', 'home.house.floors.rooms.humidity'].every((k) => ED[k]), ['climate.thermostats.next_time', 'climate.dial_min', 'climate.rooms.humidity', 'home.house.floors.rooms.humidity'].map((k) => ED[k]));
  // by name: no device data
  const st = mkStates();
  const sug = detect('climate', { type: 'custom:oriel-shell' }, { states: st });
  const tItems = (sug.find((x) => x.path === 'thermostats') || {}).items || [];
  const gf = tItems.find((i) => i.entity === 'climate.ground_floor') || {};
  check('climate auto-detect: next-change sensors matched to their thermostat by name', gf.next_time === 'sensor.ground_floor_next_time' && gf.next_temperature === 'sensor.ground_floor_next_temperature', gf);
  const rItems = (sug.find((x) => x.path === 'rooms') || {}).items || [];
  const office = rItems.find((i) => i.temperature === 'sensor.office_temperature') || {};
  check('climate auto-detect: a room humidity sensor paired by name', office.humidity === 'sensor.office_humidity', office);
  // by device: names that do not match, same device
  const st2 = Object.assign({}, st, {
    'climate.example_hall': { entity_id: 'climate.example_hall', state: 'heat', attributes: { friendly_name: 'Hall' } },
    'sensor.device_1_next_time': { entity_id: 'sensor.device_1_next_time', state: new Date(Date.now() + 3600e3).toISOString(), attributes: { device_class: 'timestamp' } },
    'sensor.device_1_next_temperature': { entity_id: 'sensor.device_1_next_temperature', state: '20', attributes: { device_class: 'temperature', unit_of_measurement: '°C' } },
    'sensor.zone_b_temperature': { entity_id: 'sensor.zone_b_temperature', state: '19', attributes: { device_class: 'temperature', unit_of_measurement: '°C' } },
    'sensor.zone_b_air_humidity': { entity_id: 'sensor.zone_b_air_humidity', state: '50', attributes: { device_class: 'humidity', unit_of_measurement: '%' } },
  });
  const ents = { 'climate.example_hall': { device_id: 'd1' }, 'sensor.device_1_next_time': { device_id: 'd1' }, 'sensor.device_1_next_temperature': { device_id: 'd1' }, 'sensor.zone_b_temperature': { device_id: 'd2', area_id: 'zone_b' }, 'sensor.zone_b_air_humidity': { device_id: 'd3', area_id: 'zone_b' } };
  const sug2 = detect('climate', { type: 'custom:oriel-shell' }, { states: st2, entities: ents });
  const hall = (((sug2.find((x) => x.path === 'thermostats') || {}).items) || []).find((i) => i.entity === 'climate.example_hall') || {};
  check('climate auto-detect: next-change sensors matched by device', hall.next_time === 'sensor.device_1_next_time' && hall.next_temperature === 'sensor.device_1_next_temperature', hall);
  const land = (((sug2.find((x) => x.path === 'rooms') || {}).items) || []).find((i) => i.temperature === 'sensor.zone_b_temperature') || {};
  check('climate auto-detect: humidity paired by area when the device differs', land.humidity === 'sensor.zone_b_air_humidity', land);
  const fsel = (g, list, name) => g.lists[0].item.fields.find((f) => f.name === name).selector.entity;
  const hs = fsel(climateSec.groups.find((g) => g.key === 'rooms'), 0, 'humidity'), nt = fsel(th, 0, 'next_time');
  const hh = SECTIONS.find((x) => x.key === 'home').groups.flatMap((g) => g.lists || []).find((l) => l.key === 'house.floors').item.lists[0].item.fields.find((f) => f.name === 'humidity').selector.entity;
  check('editor pickers: humidity lists humidity sensors; next change time lists timestamp sensors and schedules', JSON.stringify(hs.filter) === JSON.stringify({ domain: 'sensor', device_class: 'humidity' }) && JSON.stringify(hh.filter) === JSON.stringify(hs.filter) && JSON.stringify(nt.filter) === JSON.stringify([{ domain: 'sensor', device_class: 'timestamp' }, { domain: 'schedule' }]), [hs, hh, nt]);
  const hcfg = { type: 'custom:oriel-shell', home: { house: { floors: [{ name: 'G', rooms: [{ name: 'Office', temperature: 'sensor.office_temperature' }, { name: 'Hall' }] }] } } };
  const hsug = detect('home', hcfg, { states: st }).find((x) => x.path === 'house.floors.0.rooms.0.humidity');
  check('home auto-detect: a house plan room with a temperature sensor gets its humidity sensor suggested', !!hsug && hsug.value === 'sensor.office_humidity' && hsug.strong === false, hsug && { p: hsug.path, v: hsug.value });
  check('climate auto-detect: room suggestions stay unticked', (sug.find((x) => x.path === 'rooms') || {}).strong === false);
}
await clickText('.tg', 'Climate'); await p.waitForTimeout(100);
await clickText('.tabs button', 'Thermostats'); await p.waitForTimeout(100);
await clickText('.add', 'Add thermostat'); await p.waitForTimeout(100);
await R(() => { const f = window.__ed.shadowRoot.querySelector('.item[data-where="climate.thermostats.0"] ha-form'); const i = f.querySelector('input[data-name="entity"]'); i.value = 'sensor.kitchen_temperature'; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
const cNote = await R(() => window.__ed.shadowRoot.querySelector('.item[data-where="climate.thermostats.0"] .notes').textContent);
check('climate: wrong-type thermostat warns', /wrong type/.test(cNote) && /climate/.test(cNote), cNote.slice(0, 70));
await R(() => { const f = window.__ed.shadowRoot.querySelector('.item[data-where="climate.thermostats.0"] ha-form'); const i = f.querySelector('input[data-name="entity"]'); i.value = 'climate.nope'; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
const cMiss = await R(() => window.__ed.shadowRoot.querySelector('.item[data-where="climate.thermostats.0"] .notes').textContent);
check('climate: missing thermostat warns', /does not exist/.test(cMiss), cMiss.slice(0, 70));
await p.screenshot({ path: (process.env.OUT || 'dev/out') + '/editor-climate.png', fullPage: true });

// 6. theme dropdown and accent colour (General section)
await R((cfg) => { window.__out = []; window.__ed.setConfig(cfg); }, input);
await p.waitForTimeout(100);
const openGeneral = () => R(() => { const s = [...window.__ed.shadowRoot.querySelectorAll('.sec')].find((x) => x.textContent.includes('General')); if (!s.querySelector('.body')) s.querySelector('.tg').click(); });
await openGeneral(); await p.waitForTimeout(100);
await R(() => window.__ed.shadowRoot.querySelector('.ddb').click()); await p.waitForTimeout(100);
const nOpts = await R(() => window.__ed.shadowRoot.querySelectorAll('.ddl .opt').length);
const NT = (fs.readFileSync('src/theme/themes.js', 'utf8').match(/^  [\w'-]+: \{ name: '/gm) || []).length; /* every theme in THEMES */
check('theme: dropdown lists every theme with a preview', nOpts === NT && (await R(() => window.__ed.shadowRoot.querySelectorAll('.ddl .opt .sw').length)) === NT, nOpts + ' options of ' + NT);
await p.screenshot({ path: (process.env.OUT || 'dev/out') + '/editor-theme.png', fullPage: true });
await R(() => window.__ed.shadowRoot.querySelector('.ddl .opt[data-id="ember"]').click()); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('theme: picking Ember sets general.theme', out.general.theme === 'ember');
await R(() => { window.__ed.shadowRoot.querySelector('.ddb').click(); }); await p.waitForTimeout(50);
await R(() => window.__ed.shadowRoot.querySelector('.ddl .opt[data-id="classic"]').click()); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('theme: picking Classic removes the key (it is the default)', !('theme' in out.general));
const typeAccent = (v, ev) => R(({ v, ev }) => { const i = window.__ed.shadowRoot.querySelector('.ain'); i.focus(); i.value = v; i.dispatchEvent(new Event(ev)); }, { v, ev });
await typeAccent('#2457ff', 'input'); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('accent: a hex colour applies as you type', out.general.accent === '#2457ff');
await typeAccent('red', 'input'); await typeAccent('red', 'change'); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
const unfold = () => R(() => { const l = window.__ed.shadowRoot.querySelector('.warn .link'); if (l && /show/i.test(l.textContent)) l.click(); });
await unfold(); await p.waitForTimeout(50);
const accWarn = await R(() => ({ box: window.__ed.shadowRoot.querySelector('.warn').textContent, inline: !window.__ed.shadowRoot.querySelector('.abad').hidden }));
check('accent: not a hex colour gives a warning', out.general.accent === 'red' && /not a hex colour/.test(accWarn.box) && accWarn.inline, accWarn.box.trim().slice(0, 60));
await R(() => window.__ed.shadowRoot.querySelector('.acc .reset').click()); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('accent: Reset removes it', !('accent' in out.general));
// 6b. idle clock: a tab in General with the presence sensor and minutes; a missing sensor warns; nothing is written until set
const gen = (fn, arg) => R(({ src, arg }) => { const sec = [...window.__ed.shadowRoot.querySelectorAll('.sec')].find((x) => x.textContent.includes('General')); return new Function('sec', 'arg', 'return (' + src + ')(sec, arg)')(sec, arg); }, { src: fn.toString(), arg });
await gen((sec) => { [...sec.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Idle clock').click(); }); await p.waitForTimeout(100);
const idleFields = await gen((sec) => [...sec.querySelectorAll('ha-form input')].map((i) => i.dataset.name));
check('idle clock: General has an Idle clock tab with the presence sensor and minutes', idleFields.includes('idle_clock.presence') && idleFields.includes('idle_clock.minutes'), JSON.stringify(idleFields));
await gen((sec) => { const i = sec.querySelector('ha-form input[data-name="idle_clock.presence"]'); i.value = 'binary_sensor.no_such_sensor'; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
await gen((sec) => { const i = sec.querySelector('ha-form input[data-name="idle_clock.minutes"]'); i.value = '10'; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('idle clock: the sensor and minutes are saved under general.idle_clock', out.general.idle_clock && out.general.idle_clock.presence === 'binary_sensor.no_such_sensor' && Number(out.general.idle_clock.minutes) === 10, JSON.stringify(out.general.idle_clock));
await unfold(); await p.waitForTimeout(50);
const idleWarn = await R(() => window.__ed.shadowRoot.querySelector('.warn').textContent);
check('idle clock: a presence sensor that does not exist gives a warning', /no_such_sensor/.test(idleWarn) && /does not exist/.test(idleWarn), idleWarn.trim().slice(0, 90));
// 6b2. auto rotation: a tab in General with the switch and both timings; nothing is written until one is changed; it is saved under general.auto_rotate
await gen((sec) => { [...sec.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Auto rotation').click(); }); await p.waitForTimeout(100);
const arFields = await gen((sec) => [...sec.querySelectorAll('ha-form input')].map((i) => i.dataset.name));
check('auto rotation: General has an Auto rotation tab with the switch and both timings', ['auto_rotate.enabled', 'auto_rotate.idle_seconds', 'auto_rotate.after_touch_seconds'].every((n) => arFields.includes(n)), JSON.stringify(arFields));
const arLabels = await gen((sec) => sec.textContent);
check('auto rotation: the labels are in plain words', /Move through the pages by itself/.test(arLabels) && /Seconds on each page/.test(arLabels) && /Seconds to wait after a touch/.test(arLabels), arLabels.replace(/\s+/g, ' ').slice(0, 160));
await p.screenshot({ path: 'dev/out/editor-auto-rotate.png' });
await gen((sec) => { const i = sec.querySelector('ha-form input[data-name="auto_rotate.enabled"]'); i.checked = true; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
await gen((sec) => { const i = sec.querySelector('ha-form input[data-name="auto_rotate.idle_seconds"]'); i.value = '45'; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('auto rotation: the switch and the seconds are saved under general.auto_rotate', out.general.auto_rotate && out.general.auto_rotate.enabled === true && Number(out.general.auto_rotate.idle_seconds) === 45, JSON.stringify(out.general.auto_rotate));
await gen((sec) => { [...sec.querySelectorAll('button')].find((b) => b.textContent.trim() === 'General').click(); }); await p.waitForTimeout(100);
// 6c. layout: a dropdown in General (auto, tablet, phone); choosing one is saved, auto removes nothing it does not have to
await gen((sec) => { [...sec.querySelectorAll('button')].find((b) => b.textContent.trim() === 'General').click(); }); await p.waitForTimeout(100);
const layoutField = await gen((sec) => { const i = sec.querySelector('ha-form [data-name="layout"]'); return i ? { tag: i.tagName, name: i.dataset.name } : null; });
check('layout: General has a layout dropdown', !!layoutField, JSON.stringify(layoutField));
await gen((sec) => { const i = sec.querySelector('ha-form [data-name="layout"]'); i.value = 'phone'; i.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
out = await R(() => window.__out[window.__out.length - 1]);
check('layout: choosing phone is saved as general.layout', out.general.layout === 'phone', String(out.general.layout));
// 6d. the scene page style was retired in 0.8.0: General has no Page style field
const styleField = await gen((sec) => !!sec.querySelector('ha-form [data-name="page_style"]'));
check('page style: retired, General has no Page style field', !styleField);
await R((cfg) => { const c = JSON.parse(JSON.stringify(cfg)); c.general.theme = 'sunset'; window.__ed.setConfig(c); }, input); await p.waitForTimeout(100);
await openGeneral(); await p.waitForTimeout(100);
await unfold(); await p.waitForTimeout(50);
const unk = await R(() => ({ box: window.__ed.shadowRoot.querySelector('.warn').textContent, btn: window.__ed.shadowRoot.querySelector('.ddb').textContent }));
check('theme: unknown id warns and the dropdown says so', /no theme called “sunset”/.test(unk.box) && /sunset/.test(unk.btn), unk.box.trim().slice(0, 60));
const swap = await R(() => {
  const c = document.createElement('oriel-shell'); document.body.appendChild(c);
  c.setConfig({ general: { theme: 'ember' } }); const a = c.shadowRoot.getElementById('theme').textContent;
  c.setConfig({ general: { theme: 'classic' } }); const b2 = c.shadowRoot.getElementById('theme').textContent;
  c.setConfig({ general: { theme: 'nope' } }); const n = c.shadowRoot.getElementById('theme').textContent;
  c.remove(); return { ember: a.includes('--oriel-accent:255,97,21'), classic: b2.includes('--oriel-accent:185,220,138'), unknown: n === b2 };
});
check('card: a new config switches theme at once; unknown id shows Classic', swap.ember && swap.classic && swap.unknown, JSON.stringify(swap));


const sysSec_ = () => SECTIONS.find((x) => x.key === 'system').groups.flatMap((g) => g.lists || []);
// ---- System: connections have a "drawn as" kind, and auto-detect offers the hubs
{
  const sysSec = SECTIONS.find((x) => x.key === 'system'), conn = sysSec.groups.flatMap((g) => g.lists || []).find((l) => l.key === 'connections');
  const kind = conn.item.fields.find((f) => f.name === 'kind');
  check('system: connections have a kind select (auto, zigbee, zwave, remote, other) with a label', !!kind && JSON.stringify(kind.selector.select.options) === JSON.stringify(['auto', 'zigbee', 'zwave', 'remote', 'other']) && !!ED['system.connections.kind'], JSON.stringify(kind && kind.selector));
  const st = { 'binary_sensor.zigbee2mqtt_bridge_connection_state': { entity_id: 'binary_sensor.zigbee2mqtt_bridge_connection_state', state: 'on', attributes: {} },
    'sensor.example_zwa_2_status': { entity_id: 'sensor.example_zwa_2_status', state: 'ready', attributes: {} },
    'binary_sensor.remote_ui': { entity_id: 'binary_sensor.remote_ui', state: 'on', attributes: {} },
    'sensor.router_status': { entity_id: 'sensor.router_status', state: 'ready', attributes: {} },
    'sensor.example_zwave_node_status': { entity_id: 'sensor.example_zwave_node_status', state: 'alive', attributes: {} } };
  const items = ((detect('system', { type: 'custom:oriel-shell' }, { states: st }).find((x) => x.path === 'connections') || {}).items || []);
  const by = (k) => items.find((i) => i.kind === k) || {};
  check('system auto-detect: the Zigbee2MQTT bridge', by('zigbee').entity === 'binary_sensor.zigbee2mqtt_bridge_connection_state' && by('zigbee').name === 'Zigbee' && by('zigbee').ok_state === 'on', JSON.stringify(by('zigbee')));
  check('system auto-detect: the Z-Wave controller (ready)', by('zwave').entity === 'sensor.example_zwa_2_status' && by('zwave').ok_state === 'ready' && by('zwave').ok_label === 'Ready', JSON.stringify(by('zwave')));
  check('system auto-detect: remote access', by('remote').entity === 'binary_sensor.remote_ui' && by('remote').ok_label === 'Connected' && by('remote').other_label === 'Offline', JSON.stringify(by('remote')));
  check('system auto-detect: nothing else (no router, no Z-Wave node)', items.length === 3, JSON.stringify(items.map((i) => i.entity)));
  const have = { type: 'custom:oriel-shell', system: { connections: [{ name: 'Remote', entity: 'binary_sensor.remote_ui' }] } };
  const items2 = ((detect('system', have, { states: st }).find((x) => x.path === 'connections') || {}).items || []);
  check('system auto-detect: skips hubs already in the list', items2.length === 2 && !items2.some((i) => i.entity === 'binary_sensor.remote_ui'), JSON.stringify(items2.map((i) => i.entity)));
  check('system auto-detect: nothing found, nothing offered', !detect('system', { type: 'custom:oriel-shell' }, { states: { 'sensor.x': { entity_id: 'sensor.x', state: '1', attributes: {} } } }).some((x) => x.path === 'connections'));
}
// ---- Proxmox: found by what the integrations say about their entities, never by name; nothing while it is off
{
  const E = (o) => Object.fromEntries(Object.entries(o).map(([id, [platform, device_id, key, dc]]) => [id, { reg: { entity_id: id, platform, device_id, ...(key ? { translation_key: key } : {}) }, st: { entity_id: id, state: '1', attributes: dc ? { device_class: dc } : {} } }]));
  const run = (o, cfg = { enabled: true }, reg = true) => { const e = E(o), h = { states: {} }; if (reg) h.entities = {}; Object.keys(e).forEach((id) => { h.states[id] = e[id].st; if (reg) h.entities[id] = e[id].reg; }); return Object.fromEntries(detect('system', { type: 'custom:oriel-shell', system: { proxmox: cfg } }, h).filter((x) => x.path.startsWith('proxmox')).map((x) => [x.path, { v: x.value, strong: x.strong, alts: x.alts }])); };
  const EXT = { 'sensor.example_a': ['proxmox_sensors', 'd1', 'node_updates'], 'sensor.example_updates': ['other', 'd9'], 'button.example_b': ['proxmox_sensors', 'd1', 'node_reboot'], 'button.example_proxmox_restart': ['other', 'd9', '', 'restart'], 'script.example_proxmox_update': ['script', null], 'binary_sensor.example_restart_needed': ['template', null] };
  const OFF = { 'update.example_node': ['proxmoxve', 'node'], 'button.example_node_x': ['proxmoxve', 'node', '', 'restart'], 'button.example_vm_x': ['proxmoxve', 'vm', '', 'restart'], 'button.example_node_stop': ['proxmoxve', 'node'], 'update.example_addon': ['hassio', 'x'] };
  const ext = run(EXT), off = run(OFF), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('proxmox auto-detect: Extended Sensors, whatever the entities are called', eq(ext, { 'proxmox.updates': { v: 'sensor.example_a', strong: true, alts: [] }, 'proxmox.restart': { v: 'button.example_b', strong: true, alts: [] } }), JSON.stringify(ext));
  check("proxmox auto-detect: Home Assistant's own integration, the host's restart button and not a virtual machine's", eq(off, { 'proxmox.updates': { v: 'update.example_node', strong: true, alts: [] }, 'proxmox.restart': { v: 'button.example_node_x', strong: true, alts: [] } }), JSON.stringify(off));
  const two = run(Object.assign({ 'sensor.example_c': ['proxmox_sensors', 'd2', 'node_updates'], 'button.example_d': ['proxmox_sensors', 'd2', 'node_reboot'] }, EXT));
  check('proxmox auto-detect: two hosts are offered, not ticked', two['proxmox.updates'] && !two['proxmox.updates'].strong && eq(two['proxmox.updates'].alts, ['sensor.example_c']) && !two['proxmox.restart'].strong && eq(two['proxmox.restart'].alts, ['button.example_d']), JSON.stringify(two));
  const second = run(Object.assign({ 'sensor.example_c': ['proxmox_sensors', 'd2', 'node_updates'], 'button.example_d': ['proxmox_sensors', 'd2', 'node_reboot'] }, EXT), { enabled: true, updates: 'sensor.example_c' })['proxmox.restart'] || {};
  check('proxmox auto-detect: with two hosts, the restart button of the host already chosen comes first', second.v === 'button.example_d' && eq(second.alts, ['button.example_b']), JSON.stringify(second));
  const none = [run({ 'sensor.example_updates': ['other', 'd9'] }), run(EXT, { enabled: true }, false), run(EXT, {}), run(EXT, { enabled: false })];
  check('proxmox auto-detect: nothing when it is not installed, not known, or Proxmox is off', none.every((x) => eq(x, {})) && !!ext['proxmox.updates'], JSON.stringify(none));
  const sys = (fn, arg) => R(({ src, arg }) => { const sec = [...window.__ed.shadowRoot.querySelectorAll('.sec')].find((x) => x.querySelector('.tg').textContent.includes('System')); return new Function('sec', 'arg', 'return (' + src + ')(sec, arg)')(sec, arg); }, { src: fn.toString(), arg });
  if (!(await sys((sec) => !!sec.querySelector('ha-form')))) { await sys((sec) => { sec.querySelector('.tg').click(); }); await p.waitForTimeout(100); }
  const names = () => sys((sec) => [...sec.querySelectorAll('ha-form [data-name^="proxmox."]')].map((i) => i.dataset.name));
  const put = async (name, v) => { await sys((sec, a) => { const i = sec.querySelector(`ha-form [data-name="${a.name}"]`); if (!i) return; if (typeof a.v === 'boolean') i.checked = a.v; else i.value = a.v; i.dispatchEvent(new Event('change')); }, { name, v }); await p.waitForTimeout(120); };
  const n0 = await names(); await put('proxmox.enabled', true); const n1 = await names();
  check('proxmox: only the switch shows until it is on, then the six settings', eq(n0, ['proxmox.enabled']) && eq(n1, ['proxmox.enabled', 'proxmox.updates', 'proxmox.install_script', 'proxmox.install_text', 'proxmox.restart_needed', 'proxmox.restart', 'proxmox.restart_text']), JSON.stringify([n0, n1]));
  await put('proxmox.install_script', 'sensor.solar_power');
  const w = await R(() => window.__ed.shadowRoot.querySelector('.warn').textContent), o = await R(() => window.__out[window.__out.length - 1]), help = await sys((sec) => sec.textContent);
  check('proxmox: saved under system.proxmox, and a wrong entity warns', o.system.proxmox && o.system.proxmox.enabled === true && o.system.proxmox.install_script === 'sensor.solar_power' && /sensor\.solar_power is the wrong type/.test(w), JSON.stringify([o.system.proxmox, w.slice(0, 160)]));
  check('proxmox: every setting has a label, and Install says it needs your own script', n1.every((n) => !!ED['system.' + n]) && /your own script/i.test(ED['help.system.proxmox.install_script'] || ''), help.slice(0, 80));
  // things to watch: add one, set its sensor and a negative limit
  const wl = sysSec_().find((l) => l.key === 'watch');
  check('watch: System has a Things to watch list with name, sensor and both limits, all labelled', !!wl && eq(wl.item.fields.map((f) => f.name), ['name', 'entity', 'below', 'above']) && ED['system.watch'] === 'Things to watch' && ED['system.watch.below'] === 'Warn below' && ED['system.watch.above'] === 'Warn above', JSON.stringify(wl));
  check('watch: the limits take any number, negative and part numbers too', !!wl && wl.item.fields.slice(2).every((f) => f.selector.number.min === undefined && f.selector.number.max === undefined && f.selector.number.step === 'any'));
  await clickText('.add', 'Add something to watch'); await p.waitForTimeout(150);
  const putW = (name, v) => R((a) => { const i = window.__ed.shadowRoot.querySelector(`.item[data-where="system.watch.0"] ha-form [data-name="${a.name}"]`); if (!i) return; i.value = a.v; i.dispatchEvent(new Event('change')); }, { name, v });
  await putW('entity', 'sensor.solar_power'); await p.waitForTimeout(100); await putW('below', -18.5); await p.waitForTimeout(100);
  const ow = (await R(() => window.__out[window.__out.length - 1])).system.watch;
  check('watch: saved under system.watch', Array.isArray(ow) && ow.length === 1 && ow[0].entity === 'sensor.solar_power' && Number(ow[0].below) === -18.5 && !('above' in ow[0]), JSON.stringify(ow));
  await put('proxmox.install_script', ''); await put('proxmox.enabled', false); await sys((sec) => { sec.querySelector('.tg').click(); }); await p.waitForTimeout(80);
}
// ---- live_card: a YAML box (HA's object selector) in General, in each camera pop-up and in each Security camera
{
  const last = () => R(() => window.__out[window.__out.length - 1]);
  const typeObj = (where, text) => R(({ where, text }) => { const sr = window.__ed.shadowRoot, t = where ? sr.querySelector(`.item[data-where="${where}"] ha-form textarea[data-name="live_card"]`) : [...sr.querySelectorAll('textarea[data-name="live_card"]')].find((x) => !x.closest('.item')); if (!t) return false; t.value = text; t.dispatchEvent(new Event('change')); return true; }, { where, text });
  const CARD = { type: 'custom:example-camera-card' };
  await openGeneral(); await p.waitForTimeout(100);
  await gen((sec) => { [...sec.querySelectorAll('button')].find((b) => b.textContent.trim() === 'General').click(); }); await p.waitForTimeout(100);
  await typeObj(null, '{"type":"picture-entity"}'); await p.waitForTimeout(100);
  const before = await last();
  const found = await typeObj(null, JSON.stringify(CARD)); await p.waitForTimeout(100);
  let o = await last();
  const exp = JSON.parse(JSON.stringify(before)); exp.general.live_card = CARD;
  check('live_card: General has a YAML box that sets general.live_card, nothing else changes', found && JSON.stringify(deepSort(o)) === JSON.stringify(deepSort(exp)), JSON.stringify(o.general && o.general.live_card));
  const n = await R(() => window.__out.length);
  await typeObj(null, '{ not json'); await p.waitForTimeout(100);
  check('live_card: text that is not valid leaves the config unchanged', (await R(() => window.__out.length)) === n || JSON.stringify((await last()).general.live_card) === JSON.stringify(CARD));
  await clickText('.tg', 'Home'); await p.waitForTimeout(100);
  await clickText('.tabs button', 'Camera pop-ups'); await p.waitForTimeout(100);
  await clickText('.add', 'Add pop-up'); await p.waitForTimeout(150);
  const okP = await typeObj('home.camera_popups.0', JSON.stringify(CARD)); await p.waitForTimeout(100);
  o = await last();
  check('live_card: a camera pop-up has its own YAML box', okP && JSON.stringify(o.home.camera_popups[0].live_card) === JSON.stringify(CARD), JSON.stringify(o.home.camera_popups));
  await clickText('.tg', 'Security'); await p.waitForTimeout(100);
  await clickText('.tabs button', 'Cameras and batteries'); await p.waitForTimeout(100);
  await R(() => { const l = window.__ed.shadowRoot.querySelector('.item[data-where="security.cameras.0"] .lbl'); if (l) l.click(); }); await p.waitForTimeout(100);
  const okS = await typeObj('security.cameras.0', JSON.stringify(CARD)); await p.waitForTimeout(100);
  o = await last();
  check('live_card: a Security camera has its own YAML box', okS && JSON.stringify(o.security.cameras[0].live_card) === JSON.stringify(CARD), JSON.stringify(o.security.cameras[0]));
  check('live_card: no page errors', errors.length === 0, errors.join(' | ').slice(0, 200));
}

// ---- app picture: HA's media field with upload; only the ID or path is saved
{
  const last = () => R(() => window.__out[window.__out.length - 1]);
  await clickText('.tg', 'Living room'); await p.waitForTimeout(100);
  await clickText('.tabs button', 'Apps'); await p.waitForTimeout(100);
  await R(() => { const l = window.__ed.shadowRoot.querySelector('.item[data-where="living.apps.0"] .lbl'); if (l && l.getAttribute('aria-expanded') !== 'true') l.click(); }); await p.waitForTimeout(100);
  const put = (v) => R((v) => { const f = window.__ed.shadowRoot.querySelector('.item[data-where="living.apps.0"] ha-form'), i = f && f.querySelector('[data-name="picture"]'); if (!i) return null; const s = f._schema.find((x) => x.name === 'picture').selector, was = i.value; i.value = v; i.dispatchEvent(new Event('change')); return { s, was }; }, v);
  const f1 = await put('media-source://image_upload/abc'); await p.waitForTimeout(100);
  const a = (await last()).living.apps[0];
  check('app picture: a media field with upload', !!f1 && !!f1.s.media && f1.s.media.image_upload === true && JSON.stringify(f1.s.media.accept) === '["image/*"]', JSON.stringify(f1));
  check('app picture: saves the ID as text', a.picture === 'media-source://image_upload/abc', JSON.stringify(a));
  await R((c) => window.__ed.setConfig(c), await last()); await p.waitForTimeout(150);
  const f2 = await put(''); await p.waitForTimeout(100);
  check('app picture: a saved one shows in the field, and clearing it removes the key', !!f2 && f2.was === 'media-source://image_upload/abc' && !('picture' in (await last()).living.apps[0]), JSON.stringify(f2));
  check('app picture: no page errors', errors.length === 0, errors.join(' | ').slice(0, 200));
}

results.forEach((r) => console.log(r.join('  ')));
console.log('errors:', errors.length ? errors : 'none');
await b.close();
process.exit(results.some((r) => r[0] === 'FAIL') || errors.length ? 1 : 0);
