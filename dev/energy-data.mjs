/* Checks the Energy page's pure logic (src/pages/energy-data.js): the flow split and ring shares, and the
   Big consumers ranking from Home Assistant's Energy settings. Usage: node dev/energy-data.mjs. Exits 1 on a failure. */
import { flowSplit, rankConsumers, sumChanges, sumDevices, fmtPower, isHeatPump } from '../src/pages/energy-data.js';
import { icon } from '../src/util.js';
import { SECTIONS } from '../src/editor/schema.js';
import { DEFAULT_CONFIG as DEFAULTS } from '../src/config.js';
import { ED } from '../src/strings.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const near = (a, b) => Math.abs(a - b) < 1e-6;

// ---- flow split
{
  // daytime: solar 3.4, house 0.6, battery charging 1.5, exporting 1.3
  const f = flowSplit({ solar: 3.4, house: 0.6, battery: 1.5, grid: -1.3 });
  check('day: solar to house, battery and grid', near(f.s2h, 0.6) && near(f.s2b, 1.5) && near(f.s2g, 1.3) && f.b2h === 0 && f.g2h === 0 && f.h2b === 0, f);
  check('day: the house is all solar', near(f.shares.solar, 1) && f.shares.battery === 0 && f.shares.grid === 0, f.shares);
}
{
  const f = flowSplit({ solar: 0, house: 0.3, battery: 0, grid: 0.3 });
  check('night: all from the grid, nothing exported', near(f.g2h, 0.3) && f.s2g === 0 && near(f.shares.grid, 1), f);
}
{
  // battery discharging 0.6 and the grid importing 0.2 into a 1.0 kW house with 0.2 kW of solar
  const f = flowSplit({ solar: 0.2, house: 1.0, battery: -0.6, grid: 0.2 });
  const s = f.shares;
  check('evening: solar, battery and grid all feed the house', near(f.s2h, 0.2) && near(f.b2h, 0.6) && near(f.g2h, 0.2), f);
  check('evening: shares add to 100%', near(s.solar + s.battery + s.grid, 1) && near(s.battery, 0.6), s);
}
{
  const f = flowSplit({ solar: null, house: null, battery: null, grid: null });
  check('no data: nothing flows, no shares', f.s2h === 0 && f.b2h === 0 && f.g2h === 0 && f.shares.solar === 0 && f.shares.grid === 0, f);
}
{
  // the grid charges the battery overnight: grid 2.3 = house 0.3 + battery 2.0
  const f = flowSplit({ solar: 0, house: 0.3, battery: 2.0, grid: 2.3 });
  check('grid charging the battery: house to battery 2.0, house all grid', near(f.h2b, 2.0) && near(f.shares.grid, 1), f);
}

{
  // battery force-exporting at night: the export is not spare solar
  const f = flowSplit({ solar: 0, house: 0.4, battery: -3, grid: -2.6 });
  check('battery export at night: no spare solar', f.spare === 0, f);
  const d = flowSplit({ solar: 3.4, house: 0.6, battery: 1.5, grid: -1.3 });
  check('day: spare solar is the solar export', near(d.spare, 1.3), d);
}
{
  // no grid sensor: solar 1 of a 3 kW house; the unknown rest has no share
  const f = flowSplit({ solar: 1, house: 3, battery: null, grid: null });
  check('no grid sensor: solar is a third of the house, not all of it', Math.abs(f.shares.solar - 1 / 3) < 1e-6 && f.shares.grid === 0, f.shares);
}

// ---- consumers
const st = (v, a) => ({ state: String(v), attributes: a || {} });
const hass = {
  states: {
    'sensor.hp_energy': st(410, { unit_of_measurement: 'kWh', friendly_name: 'Heat pump energy' }), 'sensor.hp_power': st(420, { unit_of_measurement: 'W' }),
    'sensor.fridge_energy': st(88, { unit_of_measurement: 'kWh', friendly_name: 'Fridge energy' }), 'sensor.fridge_power': st(0.08, { unit_of_measurement: 'kW' }),
    'sensor.washer_energy': st(30, { unit_of_measurement: 'kWh', friendly_name: 'Washer energy' }), 'sensor.washer_power': st(1900, { unit_of_measurement: 'W' }),
    'sensor.tv_energy': st(5, { unit_of_measurement: 'kWh', friendly_name: 'TV energy' }), 'sensor.tv_power': st(90, { unit_of_measurement: 'W' }),
    'sensor.plug_energy': st(12, { unit_of_measurement: 'kWh', friendly_name: 'Media plug energy' }), 'sensor.plug_power': st(110, { unit_of_measurement: 'W' }),
    'sensor.pack_charged': st(1700000, { unit_of_measurement: 'Wh', friendly_name: 'Pack charged' }), 'sensor.pack_power': st(-200, { unit_of_measurement: 'W' }),
    'sensor.pack_soc': st(93, { device_class: 'battery', unit_of_measurement: '%' }),
    'sensor.kettle_energy': st(3, { unit_of_measurement: 'kWh', friendly_name: 'Kettle energy' }),
  },
  entities: {
    'sensor.hp_energy': { device_id: 'd_hp' }, 'sensor.hp_power': { device_id: 'd_hp' },
    'sensor.fridge_energy': { device_id: 'd_fr' }, 'sensor.fridge_power': { device_id: 'd_fr' },
    'sensor.washer_energy': { device_id: 'd_wa' }, 'sensor.washer_power': { device_id: 'd_wa' },
    'sensor.pack_charged': { device_id: 'd_pk' }, 'sensor.pack_power': { device_id: 'd_pk' }, 'sensor.pack_soc': { device_id: 'd_pk' },
  },
  devices: { d_hp: { name: 'Heat pump unit', name_by_user: 'Heat pump' }, d_fr: { name: 'Kitchen fridge' }, d_wa: { name: 'Washing machine' }, d_pk: { name: 'Battery pack' } },
};
const prefs = { device_consumption: [
  { stat_consumption: 'sensor.fridge_energy', stat_rate: 'sensor.fridge_power' },
  { name: 'Washer', stat_consumption: 'sensor.washer_energy', stat_rate: 'sensor.washer_power' },
  { stat_consumption: 'sensor.hp_energy', stat_rate: 'sensor.hp_power' },
  { stat_consumption: 'sensor.tv_energy', stat_rate: 'sensor.tv_power', included_in_stat: 'sensor.plug_energy' },
  { stat_consumption: 'sensor.plug_energy', stat_rate: 'sensor.plug_power' },
  { name: 'Pack', stat_consumption: 'sensor.pack_charged', stat_rate: 'sensor.pack_power' },
  { stat_consumption: 'sensor.kettle_energy' },
] };
const kwh = { 'sensor.fridge_energy': 1.1, 'sensor.washer_energy': 0.9, 'sensor.hp_energy': 3.6, 'sensor.tv_energy': 2.0, 'sensor.plug_energy': 0.4, 'sensor.pack_charged': 9.0, 'sensor.kettle_energy': 0.2 };
{
  const r = rankConsumers(prefs, kwh, hass);
  check('top 3 by today kWh: Heat pump, Fridge, Washer', JSON.stringify(r.map((x) => x.name)) === '["Heat pump","Kitchen fridge","Washer"]', r.map((x) => x.name));
  check('kWh and power now (W and kW both read as kW)', near(r[0].kwh, 3.6) && near(r[0].kw, 0.42) && near(r[1].kw, 0.08) && near(r[2].kw, 1.9), r);
  const all = rankConsumers(prefs, kwh, hass, 10).map((x) => x.name);
  check('a sub-device (included in another) is left out', !all.some((n) => /TV/.test(n)), all);
  check('a battery pack (its device has a battery sensor) is left out', !all.includes('Pack'), all);
  check('a device with no HA device is named from its friendly name', all.includes('Media plug energy') && all.includes('Kettle energy'), all);
  check('the entities a row opens', r[0].energy === 'sensor.hp_energy' && r[0].power === 'sensor.hp_power', r[0]);
}
{
  const r = rankConsumers(prefs, {}, hass);
  check('no statistics: ranked by power now', JSON.stringify(r.map((x) => x.name)) === '["Washer","Heat pump","Media plug energy"]' && r[0].kwh === null, r.map((x) => [x.name, x.kw]));
}
check('empty or missing settings: no devices', rankConsumers({ device_consumption: [] }, {}, hass).length === 0 && rankConsumers(null, {}, hass).length === 0);
check('no registry (older HA): nothing thrown, nothing dropped but sub-devices', rankConsumers(prefs, kwh, { states: hass.states }, 10).length === 6);

// ---- all devices: the whole list, its total, how power reads, and which row is the heat pump
{
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('all devices: everything the card could show, biggest first', rankConsumers(prefs, kwh, hass, Infinity).length === 6 - 1 && eq(rankConsumers(prefs, kwh, hass, Infinity).map((x) => x.name), rankConsumers(prefs, kwh, hass, 10).map((x) => x.name)));
  check('total: skips missing readings', eq(sumDevices([{ kw: 0.4, kwh: 2 }, { kw: null, kwh: 1 }, { kw: 0.1, kwh: null }]), { kw: 0.5, kwh: 3 }), sumDevices([{ kw: 0.4, kwh: 2 }]));
  check('total: no rounding noise (0.1 + 0.2 is 0.3)', eq(sumDevices([{ kw: 0.1, kwh: 0.1 }, { kw: 0.2, kwh: 0.2 }]), { kw: 0.3, kwh: 0.3 }));
  check('total: nothing reporting is null, not 0', eq(sumDevices([{ kw: null, kwh: null }]), { kw: null, kwh: null }));
  check('power: watts under 1 kW', eq([0, 0.0004, 0.42, 0.9996, 1, 2.345, null].map(fmtPower), ['0 W', '0 W', '420 W', '1.00 kW', '1.00 kW', '2.35 kW', '–']), [0, 0.0004, 0.42, 0.9996, 1, 2.345, null].map(fmtPower));
  check('heat pump: matched by power or energy sensor', isHeatPump({ power: 'sensor.a', energy: 'sensor.b' }, { power: 'sensor.a', today: '' }) && isHeatPump({ power: null, energy: 'sensor.b' }, { power: '', today: 'sensor.b' }) && !isHeatPump({ power: null, energy: 'sensor.c' }, { power: '', today: '' }));
  check('icon: plug is drawn', /d="M/.test(icon('plug')), icon('plug'));
}

// ---- statistics sum
check('sumChanges adds the hourly changes', near(sumChanges({ 'sensor.x': [{ change: 0.5 }, { change: 0.25 }, { change: null }] }, 'sensor.x'), 0.75));
check('sumChanges: no rows gives null', sumChanges({}, 'sensor.x') === null && sumChanges(null, 'sensor.x') === null);

// ---- the battery's discharged-today setting
{
  const fields = JSON.stringify(SECTIONS.find((x) => x.key === 'energy'));
  check('editor: Energy has a Battery discharged today field', fields.includes('"today.battery_discharged"'));
  check('config: battery_discharged defaults to empty', DEFAULTS.energy.today.battery_discharged === '', DEFAULTS.energy.today);
  check('editor: the field has a plain label', ED['energy.today.battery_discharged'] === 'Battery discharged today', ED['energy.today.battery_discharged']);
}

for (const [s, n, x] of results) console.log(`${s}  ${n}${s === 'FAIL' && x ? '  ' + x : ''}`);
if (results.some((r) => r[0] === 'FAIL')) process.exit(1);
