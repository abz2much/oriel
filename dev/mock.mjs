/* Generic mock Home Assistant states for the dev harness. Made-up entities only. */
const now = Date.now();
const iso = (min) => new Date(now + min * 60000).toISOString();

export const STATES = {
  // header
  'weather.home': ['partlycloudy', { temperature: 9, apparent_temperature: 6.4, humidity: 83, wind_speed: 18, wind_speed_unit: 'km/h', supported_features: 7, friendly_name: 'Home' }],
  // climate page
  'climate.ground_floor': ['heat', { friendly_name: 'Ground floor', current_temperature: 20.5, temperature: 21, hvac_action: 'heating', min_temp: 5, max_temp: 30, hvac_modes: ['heat', 'off'] }],
  'climate.first_floor': ['heat', { friendly_name: 'First floor', current_temperature: 18.5, temperature: 19, hvac_action: 'idle', min_temp: 5, max_temp: 30, hvac_modes: ['heat', 'off'] }],
  'climate.spare_room': ['unavailable', { friendly_name: 'Spare room' }],
  'sensor.ground_floor_next_time': [new Date(Date.now() + 5 * 3600e3).toISOString(), { device_class: 'timestamp', friendly_name: 'Ground floor next change' }],
  'sensor.ground_floor_next_temperature': ['21.5', { device_class: 'temperature', unit_of_measurement: '°C', friendly_name: 'Ground floor next temperature' }],
  'sensor.first_floor_next_time': [new Date(Date.now() + 3600e3).toISOString(), { device_class: 'timestamp', friendly_name: 'First floor next change' }],
  'sensor.first_floor_next_temperature': ['19', { device_class: 'temperature', unit_of_measurement: '°C', friendly_name: 'First floor next temperature' }],
  'sensor.office_temperature': ['22.3', { device_class: 'temperature', unit_of_measurement: '°C', friendly_name: 'Office temperature' }],
  'sensor.office_humidity': ['48', { device_class: 'humidity', unit_of_measurement: '%', friendly_name: 'Office humidity' }],
  'sensor.kitchen_humidity': ['61', { device_class: 'humidity', unit_of_measurement: '%', friendly_name: 'Kitchen humidity' }],
  // family page
  'todo.shopping': ['13', { friendly_name: 'Shopping list' }],
  'todo.chores': ['3', { friendly_name: 'Chores' }],
  'calendar.household': ['on', { friendly_name: 'Household' }], 'calendar.birthdays': ['off', { friendly_name: 'Birthdays' }], 'calendar.public_holidays': ['off', { friendly_name: 'Public holidays' }],
  'calendar.bin_black': ['off', { friendly_name: 'Black bin' }], 'calendar.bin_brown': ['off', { friendly_name: 'Brown bin' }], 'calendar.bin_green': ['off', { friendly_name: 'Green bin' }],
  'sensor.nova_status': ['ready', {}], 'sensor.nova_suggestions': ['3', {}], 'sensor.nova_energy_note': ['Battery will be full by 2pm, a good time to run the dishwasher.', {}],
  'sensor.nova_reminders': ['2', { friendly_name: 'Next reminder', reminders: [{ label: 'Put the bins out', time: iso(60 * 4), repeat: 'weekly' }, { label: 'Call the dentist', time: iso(60 * 20) }] }],
  'person.alex': ['home', { friendly_name: 'Alex' }],
  'person.sam': ['not_home', { friendly_name: 'Sam' }],
  'alarm_control_panel.house': ['disarmed', { friendly_name: 'House alarm' }],
  'binary_sensor.front_door': ['off', { device_class: 'door', friendly_name: 'Front door' }],
  // energy
  'sensor.solar_power': ['3400', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'Solar power' }],
  'sensor.house_power': ['600', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'House power' }],
  'sensor.battery_power': ['1500', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'Battery power' }],
  'sensor.grid_power': ['-1300', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'Grid power' }],
  'sensor.battery_level': ['62', { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'Home battery' }],
  'sensor.solar_energy_today': ['14.8', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Solar today' }],
  'sensor.grid_import_today': ['1.2', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Grid import today' }],
  'sensor.grid_export_today': ['6.1', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Grid export today' }],
  'sensor.energy_cost_today': ['-0.84', { unit_of_measurement: 'GBP', friendly_name: 'Energy cost today' }],
  'sensor.forecast_remaining_today': ['6.4', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Forecast left today' }],
  'sensor.forecast_tomorrow': ['16.2', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Forecast tomorrow' }],
  'sensor.water_today': ['67', { unit_of_measurement: 'L', friendly_name: 'Water today' }],
  'input_number.electricity_price': ['0.24', { friendly_name: 'Electricity price' }],
  'sensor.pv_east_power': ['2400', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'PV east' }],
  'sensor.pv_west_power': ['1000', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'PV west' }],
  'sensor.forecast_today': ['19.8', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Forecast today' }],
  'sensor.forecast_day_3': ['9.1', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Forecast day 3' }],
  'sensor.forecast_day_4': ['22.4', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Forecast day 4' }],
  'sensor.heatpump_power': ['420', { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'Heat pump' }],
  'sensor.heat_pump_energy_today': ['3.6', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Heat pump today' }],
  'sensor.grid_frequency': ['50.02', { unit_of_measurement: 'Hz', friendly_name: 'Grid frequency' }],
  // home room panel
  'binary_sensor.kitchen_occupancy': ['on', { device_class: 'motion', friendly_name: 'Kitchen motion' }],
  'light.kitchen': ['on', { friendly_name: 'Kitchen ceiling', brightness: 200 }],
  'light.kitchen_counter': ['off', { friendly_name: 'Counter' }],
  'switch.kitchen_hood': ['off', { friendly_name: 'Hood' }],
  'climate.home': ['heat', { friendly_name: 'Heating', temperature: 20, current_temperature: 20.5, hvac_action: 'idle', min_temp: 5, max_temp: 30 }],
  'climate.upstairs': ['heat', { friendly_name: 'Upstairs', temperature: 19, current_temperature: 19.5, hvac_action: 'heating', min_temp: 5, max_temp: 30 }],
  'script.heating_boost': ['off', { friendly_name: 'Heating boost' }],
  'script.heating_boost_cancel': ['off', { friendly_name: 'Cancel boost' }],
  'timer.heating_boost': ['idle', { friendly_name: 'Boost timer' }],
  'sensor.washer_state': ['run', { friendly_name: 'Washer' }],
  'sensor.washer_finish': [iso(42), { device_class: 'timestamp', friendly_name: 'Washer finish' }],
  'sensor.dishwasher_state': ['idle', { friendly_name: 'Dishwasher' }],
  'sensor.oven_state': ['running', { friendly_name: 'Oven' }],
  'sensor.oven_current_temp': ['120', { unit_of_measurement: '°C', friendly_name: 'Oven temperature' }],
  'sensor.oven_target_temp': ['180', { unit_of_measurement: '°C', friendly_name: 'Oven setpoint' }],
  'binary_sensor.fridge_door': ['off', { device_class: 'door', friendly_name: 'Fridge door' }],
  'sensor.fridge_temperature': ['4', { unit_of_measurement: '°C', friendly_name: 'Fridge' }],
  'sensor.freezer_temperature': ['-18', { unit_of_measurement: '°C', friendly_name: 'Freezer' }],
  'script.dinner_ready': ['off', { friendly_name: 'Dinner is ready' }],
  'todo.shopping': ['4', { friendly_name: 'Shopping list' }],
  'vacuum.robot': ['docked', { friendly_name: 'Robot vacuum', battery_level: 100 }],
  // living room
  'sensor.living_room_humidity': ['47', { unit_of_measurement: '%', friendly_name: 'Living room humidity' }],
  'binary_sensor.living_room_window': ['off', { device_class: 'window', friendly_name: 'Living room window' }],
  'binary_sensor.patio_door': ['on', { device_class: 'door', friendly_name: 'Patio door' }],
  'cover.lounge_blinds': ['open', { friendly_name: 'Blinds' }],
  'media_player.living_room_speaker': ['playing', { friendly_name: 'Speaker', volume_level: 0.3, source: 'TV' }],
  'media_player.tv': ['on', { friendly_name: 'TV', source: 'HDMI 1' }],
  'media_player.streamer': ['playing', { friendly_name: 'Streamer', app_id: 'com.example.video', app_name: 'Video' }],
  'remote.streamer': ['on', { friendly_name: 'Streamer remote', current_activity: 'com.example.video' }],
  'scene.relax': ['2026-10-25T18:00:00+00:00', { friendly_name: 'Relax' }],
  'scene.bright': ['2026-10-25T18:00:00+00:00', { friendly_name: 'Bright' }],
  'light.living_room_ceiling': ['on', { friendly_name: 'Ceiling', brightness: 180, color_mode: 'color_temp', color_temp_kelvin: 2700 }],
  'light.living_room_lamp': ['off', { friendly_name: 'Floor lamp' }],
  'script.tv_hdmi_1': ['off', {}], 'script.tv_hdmi_2': ['off', {}],
  // security
  'binary_sensor.landing_motion': ['off', { device_class: 'motion', friendly_name: 'Landing motion' }],
  'camera.front': ['idle', { friendly_name: 'Front' }],
  'camera.garden': ['unavailable', { friendly_name: 'Garden' }],
  'binary_sensor.front_motion': ['on', { device_class: 'motion' }],
  'binary_sensor.front_person': ['off', { device_class: 'occupancy' }],
  'binary_sensor.garden_motion': ['off', { device_class: 'motion' }],
  'binary_sensor.doorbell': ['off', {}],
  'sensor.front_door_battery': ['84', { unit_of_measurement: '%', device_class: 'battery' }],
  'sensor.landing_motion_battery': ['22', { unit_of_measurement: '%', device_class: 'battery' }],
  'binary_sensor.alarm_hub_connected': ['on', { device_class: 'connectivity' }],
  // vacuum
  'vacuum.upstairs': ['cleaning', { friendly_name: 'Upstairs vacuum', battery_level: 64, fan_speed: 'standard' }],
  'select.robot_suction': ['standard', { friendly_name: 'Suction', options: ['quiet', 'standard', 'strong', 'max'] }],
  'automation.vacuum_weekdays': ['on', { friendly_name: 'Vacuum on weekdays', last_triggered: iso(-60 * 30) }],
  'sensor.robot_last_clean': [iso(-60 * 30), { device_class: 'timestamp' }],
  // a made-up Dreame robot (fictional ids and rooms)
  'sensor.robot_state': ['charging_completed', { friendly_name: 'Robot state' }],
  'sensor.robot_current_room': ['Kitchen', { friendly_name: 'Robot current room' }],
  'sensor.robot_cleaning_progress': ['unavailable', { unit_of_measurement: '%' }],
  'sensor.robot_battery': ['100', { unit_of_measurement: '%', device_class: 'battery' }],
  'sensor.robot_cleaned_area': ['42', { unit_of_measurement: 'm²' }],
  'sensor.robot_cleaning_time': ['0', { unit_of_measurement: 'min', device_class: 'duration' }],
  'sensor.robot_filter_left': ['60', { unit_of_measurement: '%' }],
  'sensor.robot_filter_time_left': ['90', { unit_of_measurement: 'h', device_class: 'duration' }],
  'sensor.robot_wheels_left': ['100', { unit_of_measurement: '%' }],
  'sensor.robot_wheels_time_left': ['1.25', { unit_of_measurement: 'd', device_class: 'duration' }],
  'sensor.robot_scale_inhibitor_left': ['66', { unit_of_measurement: '%' }],
  'sensor.robot_scale_inhibitor_time_left': ['726', { unit_of_measurement: 'd', device_class: 'duration' }],
  'sensor.robot_clean_water_tank_status': ['installed', {}],
  'sensor.robot_dirty_water_tank_status': ['installed', {}],
  'sensor.robot_dust_bag_status': ['installed', {}],
  'sensor.robot_detergent_status': ['installed', {}],
  'sensor.robot_mop_pad': ['installed', {}],
  'sensor.robot_low_water_warning': ['no_warning', {}],
  'sensor.robot_base_days': ['2', { unit_of_measurement: 'd' }],
  'select.robot_mode': ['sweeping_and_mopping', { friendly_name: 'Cleaning mode', options: ['sweeping', 'mopping', 'sweeping_and_mopping', 'mopping_after_sweeping'] }],
  'script.clean_downstairs': ['off', { friendly_name: 'Clean downstairs' }],
  'camera.robot_map': ['idle', {
    friendly_name: 'Robot map',
    charger_position: { x: 400, y: 300, a: 90 }, vacuum_position: { x: 400, y: 450, a: 90 },
    rooms: {
      1: { room_id: 1, name: 'Kitchen', order: 1, x0: 0, y0: 0, x1: 3000, y1: 3500, x: 1500, y: 1750 },
      2: { room_id: 2, name: 'Hallway', order: 2, x0: 3000, y0: 0, x1: 4200, y1: 5000, x: 3600, y: 2500 },
      3: { room_id: 3, name: 'Living room', order: 3, x0: 4200, y0: 0, x1: 8500, y1: 4500, x: 6350, y: 2250 },
      4: { room_id: 4, name: 'Bathroom', order: 4, x0: 0, y0: 3500, x1: 3000, y1: 5500, x: 1500, y: 4500 },
      5: { room_id: 5, name: 'Utility room', order: 5, x0: 4200, y0: 4500, x1: 6500, y1: 6500, x: 5350, y: 5500 },
    },
  }],
  // system
  'sensor.uptime': [iso(-60 * 24 * 3 - 200), { device_class: 'timestamp' }],
  'sensor.processor_use': ['18', { unit_of_measurement: '%' }],
  'sensor.memory_use': ['41', { unit_of_measurement: '%' }],
  'sensor.disk_use': ['77', { unit_of_measurement: '%' }],
  'sensor.processor_temperature': ['52', { unit_of_measurement: '°C' }],
  'update.home_assistant_core_update': ['off', { installed_version: '2026.10.4' }],
  'update.some_addon': ['on', { friendly_name: 'Some add-on' }],
  'sensor.backup_last': [iso(-600), { device_class: 'timestamp' }],
  'sensor.backup_next': [iso(500), { device_class: 'timestamp' }],
  'sensor.remote_battery': ['12', { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'TV remote battery' }],
  'light.garage': ['unavailable', { friendly_name: 'Garage light' }],
  // house rooms
  'sensor.living_room_temperature': ['21.2', { unit_of_measurement: '°C', friendly_name: 'Living room temperature' }],
  'sensor.kitchen_temperature': ['20.4', { unit_of_measurement: '°C', friendly_name: 'Kitchen temperature' }],
  'sensor.bedroom_temperature': ['18.9', { unit_of_measurement: '°C', friendly_name: 'Bedroom temperature' }],
  'binary_sensor.living_room_presence': ['off', { device_class: 'occupancy', friendly_name: 'Living room presence' }],
  'binary_sensor.kitchen_presence': ['on', { device_class: 'occupancy', friendly_name: 'Kitchen presence' }],
  'binary_sensor.bedroom_presence': ['off', { device_class: 'occupancy', friendly_name: 'Bedroom presence' }],
};

export function mkStates(over) {
  const o = {};
  for (const [k, v] of Object.entries(Object.assign({}, STATES, over || {}))) {
    o[k] = { entity_id: k, state: v[0], attributes: v[1] || {}, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() };
  }
  return o;
}

/* Browser-side callWS mock, as source text: history for power sensors, a small shopping list. */
export const CALLWS_SRC = `async (m) => {
  window.__ws.push(m && m.type);
  if (m && m.type === 'history/history_during_period' && window.__histFail && (m.entity_ids || []).some((id) => /^climate\.|^weather\.|_temperature$/.test(id))) throw new Error('history not available'); /* a test opts in */
  if (m && m.type === 'history/history_during_period' && (m.entity_ids || []).some((id) => id.startsWith('climate.'))) {
    // current_temperature and hvac_action are attributes: only there when the request asks for attributes.
    // The first thermostat heats one hour in four; a weather entity in the same request gets its temperature.
    const out = {}, t1 = Date.parse(m.end_time) / 1000, t0 = Date.parse(m.start_time) / 1000, withAttr = !m.minimal_response && !m.no_attributes;
    (m.entity_ids || []).filter((id) => id.startsWith('climate.')).forEach((id, k) => {
      const a = [];
      for (let t = t0; t <= t1; t += 1800) {
        const gap = k === 0 && t > t0 + 4.2 * 3600 && t < t0 + 5.6 * 3600, v = 19 + k * 1.5 + 1.6 * Math.sin((t - t0) / 3600 / 12 * Math.PI * 2);
        const act = k === 0 && Math.floor((t - t0) / 3600) % 4 === 3 ? 'heating' : 'idle';
        a.push(gap ? { s: 'unavailable', a: {}, lu: t } : { s: 'heat', a: withAttr ? { current_temperature: Math.round(v * 2) / 2, hvac_action: act } : undefined, lu: t });
      }
      out[id] = id === 'climate.spare_room' ? [{ s: 'unavailable', a: {}, lu: t0 }] : a;
    });
    (m.entity_ids || []).filter((id) => id.startsWith('weather.')).forEach((id) => {
      const a = []; for (let t = t0; t <= t1; t += 3600) a.push({ s: 'cloudy', a: withAttr ? { temperature: Math.round((9 + 1.5 * Math.sin((t - t0) / 3600 / 12 * Math.PI)) * 10) / 10 } : undefined, lu: t });
      out[id] = a;
    });
    return out;
  }
  if (m && m.type === 'history/history_during_period' && (m.entity_ids || []).length && m.entity_ids.every((id) => /^sensor\..*temperature$/.test(id))) {
    // room temperatures for the Climate trend arrows: living room rising, bedroom falling, the rest steady
    const out = {}, t1 = Date.parse(m.end_time) / 1000, t0 = Date.parse(m.start_time) / 1000, NOW = { living: 21.2, kitchen: 20.4, bedroom: 18.9 };
    m.entity_ids.forEach((id) => {
      const key = Object.keys(NOW).find((k) => id.includes(k)), end = key ? NOW[key] : 20, slope = /living/.test(id) ? 0.5 : /bedroom/.test(id) ? -0.5 : 0, a = [];
      for (let t = t0; t <= t1; t += 900) a.push({ s: String(Math.round((end - slope * (t1 - t) / 3600) * 10) / 10), lu: t });
      out[id] = a;
    });
    return out;
  }
  if (m && m.type === 'history/history_during_period') {
    const out = {}, t1 = Date.parse(m.end_time) / 1000, t0 = Date.parse(m.start_time) / 1000;
    (m.entity_ids || []).forEach((id) => {
      const sol = /solar/.test(id), a = [];
      for (let t = t0; t <= t1; t += 900) {
        const h = ((t % 86400) / 3600 + 1) % 24;
        const w = sol ? Math.max(0, Math.sin((h - 6.5) / 12.5 * Math.PI)) * 3800
          : (300 + Math.max(0, Math.sin((h - 6) / 3 * Math.PI)) * (h < 9.5 ? 900 : 0) + (h > 16 && h < 22 ? 1300 * Math.sin((h - 16) / 6 * Math.PI) : 0) + (h > 11 && h < 14 ? 400 : 0));
        a.push({ s: String(Math.round(w)), lu: t });
      }
      out[id] = a;
    });
    return out;
  }
  if (m && m.type === 'call_service' && m.domain === 'weather' && m.service === 'get_forecasts') {
    const out = [], now = new Date(), conds = ['partlycloudy', 'rainy', 'sunny', 'cloudy', 'sunny', 'rainy', 'cloudy'];
    if (m.service_data.type === 'daily') for (let i = 0; i < 7; i++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12); out.push({ datetime: d.toISOString(), condition: conds[i], temperature: 12 + (i % 3) * 2, templow: 5 + (i % 4), precipitation_probability: conds[i] === 'rainy' ? 70 : 10 }); }
    else { const h0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours()); for (let i = 0; i < 24; i++) { const d = new Date(h0.getTime() + i * 3600000); out.push({ datetime: d.toISOString(), condition: 'cloudy', temperature: 9 + 4 * Math.sin((d.getHours() - 8) / 24 * 2 * Math.PI), precipitation_probability: i % 5 === 0 ? 40 : 0 }); } }
    return { context: {}, response: { [m.target.entity_id]: { forecast: out } } };
  }
  if (m && m.type === 'todo/item/list') return { items: m.entity_id === 'todo.chores' ? [ { uid: 'c1', summary: 'Water the plants', status: 'needs_action' }, { uid: 'c2', summary: 'Take out recycling', status: 'needs_action' }, { uid: 'c3', summary: 'Change bedding', status: 'needs_action' }, { uid: 'c4', summary: 'Wipe the hob', status: 'completed' } ] : ['Milk', 'Bread', 'Eggs', 'Bananas', 'Washing-up liquid', 'Pasta', 'Tomatoes', 'Cheese', 'Rice', 'Butter', 'Apples', 'Yoghurt', 'Coffee'].map((n, i) => ({ uid: 's' + i, summary: n, status: 'needs_action' })).concat([{ uid: 'd1', summary: 'Salt', status: 'completed' }, { uid: 'd2', summary: 'Flour', status: 'completed' }]) };
  // a fictional day of security events (seconds ago → logbook rows), so the Security strip has dots in the pictures
  if (m && m.type === 'logbook/get_events') {
    const now = Date.now() / 1000, ev = (h, id, state) => ({ when: now - h * 3600, entity_id: id, state });
    return [ev(20, 'alarm_control_panel.house', 'armed_night'), ev(13, 'alarm_control_panel.house', 'disarmed'), ev(12.5, 'binary_sensor.front_door', 'on'), ev(12.48, 'binary_sensor.front_door', 'off'),
      ev(9, 'binary_sensor.doorbell', 'on'), ev(8.9, 'binary_sensor.front_person', 'on'), ev(4, 'binary_sensor.patio_door', 'on'), ev(1.2, 'binary_sensor.front_person', 'on')]
      .filter((e) => !m.entity_ids || m.entity_ids.indexOf(e.entity_id) >= 0);
  }
  // Home Assistant's Energy settings: only when a test opts in (window.__energyPrefs), so other checks keep the configured consumers
  if (m && m.type === 'energy/get_prefs') return window.__energyPrefs || { energy_sources: [], device_consumption: [] };
  if (m && m.type === 'recorder/statistics_during_period') {
    const out = {}, kwh = window.__energyKwh || {}, hrs = 8;
    (m.statistic_ids || []).forEach((id) => { if (kwh[id] !== undefined) out[id] = Array.from({ length: hrs }, (_, i) => ({ start: i, change: kwh[id] / hrs })); });
    return out;
  }
  return {};
}`;

/* Opt-in Energy settings for the Big consumers card: five devices, one inside another (left out) and one battery pack (left out). */
export const ENERGY_DEVICES = {
  states: {
    'sensor.heat_pump_energy': ['1210', { unit_of_measurement: 'kWh', device_class: 'energy', state_class: 'total_increasing', friendly_name: 'Heat pump energy' }],
    'sensor.washer_energy': ['310', { unit_of_measurement: 'kWh', device_class: 'energy', state_class: 'total_increasing', friendly_name: 'Washer energy' }],
    'sensor.washer_power': ['1900', { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Washer power' }],
    'sensor.fridge_energy': ['95', { unit_of_measurement: 'kWh', device_class: 'energy', state_class: 'total_increasing', friendly_name: 'Fridge energy' }],
    'sensor.fridge_power': ['80', { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Fridge power' }],
    'sensor.tv_energy': ['40', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'TV energy' }],
    'sensor.media_plug_energy': ['60', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Media plug energy' }],
    'sensor.media_plug_power': ['110', { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Media plug power' }],
    'sensor.pack_charged_energy': ['1700', { unit_of_measurement: 'kWh', device_class: 'energy', friendly_name: 'Pack charged energy' }],
    'sensor.pack_level': ['93', { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'Pack level' }],
  },
  entities: {
    'sensor.heat_pump_energy': { device_id: 'dev_hp' }, 'sensor.heatpump_power': { device_id: 'dev_hp' },
    'sensor.washer_energy': { device_id: 'dev_wa' }, 'sensor.washer_power': { device_id: 'dev_wa' },
    'sensor.fridge_energy': { device_id: 'dev_fr' }, 'sensor.fridge_power': { device_id: 'dev_fr' },
    'sensor.pack_charged_energy': { device_id: 'dev_pk' }, 'sensor.pack_level': { device_id: 'dev_pk' },
  },
  devices: { dev_hp: { name: 'Heat pump' }, dev_wa: { name: 'Washing machine', name_by_user: 'Washer' }, dev_fr: { name: 'Fridge freezer' }, dev_pk: { name: 'Battery pack' } },
  prefs: { energy_sources: [], device_consumption: [
    { stat_consumption: 'sensor.fridge_energy', stat_rate: 'sensor.fridge_power' },
    { stat_consumption: 'sensor.washer_energy', stat_rate: 'sensor.washer_power' },
    { stat_consumption: 'sensor.heat_pump_energy', stat_rate: 'sensor.heatpump_power' },
    { stat_consumption: 'sensor.tv_energy', included_in_stat: 'sensor.media_plug_energy' },
    { stat_consumption: 'sensor.media_plug_energy', stat_rate: 'sensor.media_plug_power' },
    { stat_consumption: 'sensor.pack_charged_energy' },
  ] },
  kwh: { 'sensor.heat_pump_energy': 3.6, 'sensor.washer_energy': 0.9, 'sensor.fridge_energy': 1.2, 'sensor.tv_energy': 2.5, 'sensor.media_plug_energy': 0.4, 'sensor.pack_charged_energy': 6.0 },
};

/* Browser-side callApi mock: the calendar REST API (calendars/<entity>?start=&end=), dates relative to "now". */
export const CALLAPI_SRC = `async (method, path) => {
  window.__api.push(path);
  const m = /^calendars\\/([^?]+)\\?start=([^&]+)&end=([^&]+)/.exec(path); if (!m) return {};
  const id = m[1], a = new Date(decodeURIComponent(m[2])), b = new Date(decodeURIComponent(m[3])), n = new Date();
  const day = (i, h, mi) => new Date(n.getFullYear(), n.getMonth(), n.getDate() + i, h || 0, mi || 0);
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const timed = (i, h, mi, mins, summary) => ({ summary, start: { dateTime: day(i, h, mi).toISOString() }, end: { dateTime: new Date(day(i, h, mi).getTime() + mins * 60000).toISOString() } });
  const allDay = (i, summary, days) => ({ summary, start: { date: ymd(day(i)) }, end: { date: ymd(day(i + (days || 1))) } });
  const all = {
    'calendar.household': [timed(0, 9, 30, 30, 'School run'), timed(0, 18, 0, 60, 'Football practice'), timed(1, 10, 0, 45, 'Dentist'), timed(3, 19, 0, 90, 'Parents evening'), allDay(5, 'Garden party')],
    'calendar.birthdays': [allDay(0, 'Alex birthday'), allDay(4, 'Sam birthday')],
    'calendar.public_holidays': [allDay(1, 'Bank holiday')],
    'calendar.bin_black': [allDay(1, 'Black bin'), allDay(15, 'Black bin')],
    'calendar.bin_brown': [allDay(9, 'Brown bin')],
    'calendar.bin_green': [allDay(3, 'Green bin')],
  };
  return (all[id] || []).filter((e) => { const s = new Date(e.start.dateTime || e.start.date + 'T00:00:00'); return s < b && s >= new Date(a.getTime() - 86400000); });
}`;
