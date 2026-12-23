/* Checks the System page's pure logic (src/pages/system-data.js): how each hub is drawn, whether a connection is OK,
   host values running high, low batteries and unavailable entities, what "needs you", the headline, where things sit
   round the tower and when the "+N more" slot appears; and the drawing (src/pages/system-art.js).
   Usage: node dev/system-data.mjs. Exits 1 on a failure. */
import {
  hubKind, connStatus, hostHigh, lowBatteries, unavailableRows, needs, headline, slots, layoutThings, pxState, pxNotice, watchRows,
} from '../src/pages/system-data.js';
import { sysPalette, ringSvg, towerSvg, thingSvg, lineSvg, ART_CSS } from '../src/pages/system-art.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- hubKind
check('hubKind: Zigbee2MQTT bridge', hubKind('binary_sensor.zigbee2mqtt_bridge_connection_state') === 'zigbee');
check('hubKind: Z-Wave controller', hubKind('sensor.example_zwa_2_status') === 'zwave');
check('hubKind: remote access', hubKind('binary_sensor.remote_ui') === 'remote');
check('hubKind: anything else', hubKind('sensor.router_status') === 'other');
check('hubKind: an explicit kind wins, auto guesses', hubKind('binary_sensor.remote_ui', 'zigbee') === 'zigbee' && hubKind('binary_sensor.remote_ui', 'auto') === 'remote');
check('hubKind: an unknown kind falls back to the guess', hubKind('binary_sensor.remote_ui', 'banana') === 'remote');

// ---- connStatus
check('connStatus: on is OK by default', eq(connStatus('on'), { ok: true, reporting: true }));
check('connStatus: off is not OK but reporting', eq(connStatus('off'), { ok: false, reporting: true }));
check('connStatus: ok_state ready', eq(connStatus('ready', 'ready'), { ok: true, reporting: true }) && eq(connStatus('jammed', 'ready'), { ok: false, reporting: true }));
check('connStatus: an empty ok_state means on', eq(connStatus('on', ''), { ok: true, reporting: true }));
check('connStatus: unavailable is not OK and not reporting', eq(connStatus('unavailable'), { ok: false, reporting: false }) && eq(connStatus(undefined), { ok: false, reporting: false }));

// ---- hostHigh
check('hostHigh: thresholds 85 / 90 / 90', eq(hostHigh({ cpu: 85, memory: 89, disk: 90 }).map((x) => x.key), ['cpu', 'disk']));
check('hostHigh: missing values are never high', hostHigh({ cpu: null, memory: null, disk: null }).length === 0 && hostHigh({}).length === 0);

// ---- lowBatteries and unavailableRows (as today's page counted them)
const st = (id, state, a = {}) => [id, { entity_id: id, state, attributes: a }];
const states = Object.fromEntries([
  st('sensor.remote_battery', '12', { device_class: 'battery', friendly_name: 'TV remote battery' }),
  st('sensor.door_battery', '19', { device_class: 'battery', friendly_name: 'Door' }),
  st('sensor.full_battery', '80', { device_class: 'battery', friendly_name: 'Full' }),
  st('sensor.gone_battery', 'unavailable', { device_class: 'battery', friendly_name: 'Gone' }),
  st('sensor.a', 'unavailable'), st('sensor.b', 'unavailable'), st('sensor.c', 'unavailable'),
  st('switch.a', 'unavailable'), st('switch.b', 'unavailable'), st('button.a', 'unavailable'),
  st('light.a', 'unavailable'), st('update.a', 'unavailable'), st('automation.a', 'unavailable'),
]);
const low = lowBatteries(states, 20);
check('lowBatteries: below the limit, lowest first, " battery" trimmed from the name', eq(low.map((x) => [x[0], x[1]]), [['TV remote', 12], ['Door', 19]]), low);
const un = unavailableRows(states, { sensor: 'Sensors', switch: 'Switches', button: 'Buttons' });
check('unavailableRows: total skips update and automation', un.total === 8, un);
check('unavailableRows: top 3 domains then other', eq(un.rows, [['Sensors', 4], ['Switches', 2], ['Buttons', 1], ['Other', 1]]), un.rows);

// ---- needs
const items = needs({ updates: 2, stale: true, conns: [{ name: 'Zigbee', ok: false, reporting: true, other: 'Offline' }, { name: 'Z-Wave', ok: true, reporting: true }], high: [], low: [['TV remote', 12]], nova: { bad: true } });
check('needs: order and wording', eq(items, ['2 updates waiting', 'Backups are stale', 'Zigbee offline', 'TV remote 12% battery', 'Nova offline']), items);
check('needs: one update', eq(needs({ updates: 1, stale: false, conns: [], high: [], low: [], nova: null }), ['1 update waiting']));
check('needs: Nova off adds nothing; an unreported connection says so', eq(needs({ updates: 0, stale: false, conns: [{ name: 'Zigbee', ok: false, reporting: false }], high: [], low: [], nova: null }), ['Zigbee not reporting']));
check('needs: a failed connection with no other_label', eq(needs({ updates: 0, stale: false, conns: [{ name: 'Hub', ok: false, reporting: true }], high: [], low: [], nova: null }), ['Hub offline']));
check('needs: several low batteries make one line', eq(needs({ updates: 0, stale: false, conns: [], high: [], low: [['a', 5], ['b', 9], ['c', 11]], nova: null }), ['3 batteries low']));
check('needs: host values running high', eq(needs({ updates: 0, stale: false, conns: [], high: [{ key: 'cpu', v: 91 }, { key: 'disk', v: 95 }], low: [], nova: { bad: false } }), ['Processor at 91%', 'Disk at 95%']));
check('needs: nothing wrong', needs({ updates: 0, stale: false, conns: [], high: [], low: [], nova: { bad: false } }).length === 0);

// ---- headline
check('headline: all good', eq(headline([], '19:30'), { ok: true, head: 'All good', sub: 'Checked 19:30 · nothing needs you' }));
check('headline: one', eq(headline(['Zigbee offline'], '19:30'), { ok: false, head: '1 thing needs you', sub: 'Zigbee offline' }));
check('headline: five items show three and +2 more', eq(headline(['a', 'b', 'c', 'd', 'e'], ''), { ok: false, head: '5 things need you', sub: 'a · b · c · +2 more' }));

// ---- slots and layoutThings
for (let n = 0; n <= 6; n++) {
  const s = slots(n);
  check(`slots(${n}): ${n} points inside the drawing, clear of the tower and each other`, s.length === n
    && s.every((p) => p.x >= 50 && p.x <= 520 && p.y >= 60 && p.y <= 540 && !(Math.abs(p.x - 285) < 90 && p.y < 420))
    && s.every((p, i) => s.every((q, j) => i === j || Math.abs(p.x - q.x) >= 130 || Math.abs(p.y - q.y) >= 90)), s);
}
check('slots: more than 6 asks for 6', slots(9).length === 6);
check('slots(2): the pair sits above the ring, in the same places as the top pair of 3', eq(slots(2), slots(3).slice(0, 2)) && slots(2).every((p) => p.y < 330 - 100), slots(2));
check('layoutThings: 6 are all drawn', layoutThings([1, 2, 3, 4, 5, 6]).more.length === 0 && layoutThings([1, 2, 3, 4, 5, 6]).drawn.length === 6);
check('layoutThings: 8 → 5 drawn and 3 more', eq([layoutThings([1, 2, 3, 4, 5, 6, 7, 8]).drawn.length, layoutThings([1, 2, 3, 4, 5, 6, 7, 8]).more], [5, [6, 7, 8]]));

// ---- the drawing
const P = sysPalette(), A = { x: 0, y: 0 }, Z = { x: 100, y: 100 };
const ys = (svg) => [...svg.matchAll(/(?:cy|y|y1|y2)="(-?[\d.]+)"|[ ,](-?[\d.]+)(?=[ "z])/g)].map((m) => parseFloat(m[1] || m[2])).filter((v) => !isNaN(v));
const h = (svg) => { const v = ys(svg); return Math.max(...v) - Math.min(...v); };
check('lineSvg: an OK line flows', /class="flow"/.test(lineSvg(A, Z, false)));
check('lineSvg: a bad line does not flow and has the cross', !/class="flow"/.test(lineSvg(A, Z, true)) && /sy-x/.test(lineSvg(A, Z, true)));
check('towerSvg: fans spin; the power light blinks only when something needs you', /class="spin"/.test(towerSvg(false, P)) && !/blink/.test(towerSvg(false, P)) && /blink/.test(towerSvg(true, P)));
check('thingSvg: the Z-Wave antenna is taller than the Zigbee one', h(thingSvg('zwave', false, P)) > h(thingSvg('zigbee', false, P)), [h(thingSvg('zwave', false, P)), h(thingSvg('zigbee', false, P))]);
check('thingSvg: every kind draws something', ['zigbee', 'zwave', 'remote', 'other', 'backups', 'nova'].every((k) => thingSvg(k, false, P).length > 50));
check('thingSvg: an unknown kind draws the generic hub', thingSvg('banana', false, P) === thingSvg('other', false, P));
check('thingSvg: a bad thing blinks, an OK one glows', /blink/.test(thingSvg('zigbee', true, P)) && !/blink/.test(thingSvg('zigbee', false, P)) && /glow/.test(thingSvg('zigbee', false, P)));
const all = ringSvg(true) + ringSvg(false) + lineSvg(A, Z, true) + lineSvg(A, Z, false) + towerSvg(true, P) + thingSvg('zigbee', true, P);
check('status colours are theme variables, not fixed hex', !/#e0a|#e8a|#6f9a5c|#7fae63|#8fc27a/i.test(all) && /var\(--sy-warn\)/.test(ringSvg(true)) && /var\(--sy-ok\)/.test(ringSvg(false)));
check('ART_CSS: reduced motion stops all four animations', /prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.flow[^}]*\.glow[^}]*\.blink[^}]*\.spin[^}]*animation:\s*none/.test(ART_CSS), ART_CSS.slice(-220));
check('ART_CSS: the status colours come from the theme', /--sy-ok:\s*rgb\(var\(--oriel-good-bar\)\)/.test(ART_CSS) && /--sy-warn:\s*rgb\(var\(--oriel-warn-mark\)\)/.test(ART_CSS));
check('sysPalette: a dark theme differs from light', JSON.stringify(sysPalette('midnight-signal')) !== JSON.stringify(sysPalette()));
check('sysPalette: dark themes differ from each other', JSON.stringify(sysPalette('midnight-signal')) !== JSON.stringify(sysPalette('cocoa-bark')));
check('the drawing has nothing active inside', !/<script|\son[a-z]+=/i.test(all + thingSvg('nova', false, P)));

// ---- Proxmox (system.proxmox): updates, restart, what the buttons may do, the headline and the header notice
const C = { enabled: true, updates: 'sensor.u', install_script: 'script.i', restart_needed: 'binary_sensor.r', restart: 'button.r' };
const px = (o, c = C) => pxState(c, (id) => o[id]);
check('px: off is null', pxState({ ...C, enabled: false }, () => '9') === null);
[['9', 'waiting', 9], ['9.0', 'waiting', 9], ['0', 'none', 0], ['-1', 'bad', null], ['', 'bad', null], ['lots', 'bad', null],
 ['unknown', 'bad', null], ['unavailable', 'bad', null], [undefined, 'bad', null]].forEach(([s, kind, n]) =>
  check('px: sensor ' + s, eq(px({ 'sensor.u': s }).updates, { kind, n })));
const U = { ...C, updates: 'update.u' };
check('px: update on, no count', eq(px({ 'update.u': 'on' }, U).updates, { kind: 'waiting', n: null }));
check('px: update off', eq(px({ 'update.u': 'off' }, U).updates, { kind: 'none', n: 0 }));
check('px: update unavailable', px({ 'update.u': 'unavailable' }, U).updates.kind === 'bad');
check('px: install only while waiting, with a script', px({ 'sensor.u': '2' }).canInstall && !px({ 'sensor.u': '0' }).canInstall
  && !px({}).canInstall && !px({ 'sensor.u': '2' }, { ...C, install_script: '' }).canInstall);
check('px: restart follows its sensor', px({ 'binary_sensor.r': 'on' }).canRestart && !px({ 'binary_sensor.r': 'off' }).canRestart
  && px({ 'binary_sensor.r': 'unavailable' }).restart === 'unknown' && !px({ 'binary_sensor.r': 'unavailable' }).canRestart);
const noSensor = px({}, { ...C, restart_needed: '' });
check('px: no restart sensor means the button is always there', noSensor.restart === null && noSensor.canRestart);
check('px: headline lines', eq(needs({ px: px({ 'sensor.u': '9', 'binary_sensor.r': 'on' }) }), ['9 Proxmox updates waiting', 'Proxmox needs a restart']));
check('px: one, uncounted and failing', eq(['1', 'x'].map((v) => needs({ px: px({ 'sensor.u': v, 'binary_sensor.r': 'off' }) })[0]), ['1 Proxmox update waiting', "Can't check Proxmox for updates"])
  && needs({ px: px({ 'update.u': 'on', 'binary_sensor.r': 'off' }, U) })[0] === 'Proxmox updates waiting');
check('px: notice', eq(pxNotice(px({ 'sensor.u': '9', 'binary_sensor.r': 'on' })), { full: 'Proxmox · 9 updates', short: '9' })
  && eq(pxNotice(px({ 'sensor.u': '1' })), { full: 'Proxmox · 1 update', short: '1' })
  && eq(pxNotice(px({ 'sensor.u': '0', 'binary_sensor.r': 'on' })), { full: 'Proxmox · restart needed', short: '' })
  && eq(pxNotice(px({ 'update.u': 'on' }, U)), { full: 'Proxmox · updates', short: '' })
  && pxNotice(px({})) === null && pxNotice(null) === null);

// ---- Watching (system.watch): the user's own limits
const W = (v, o = {}) => watchRows([{ name: 'Salt', entity: 'sensor.s', ...o }], () => (v === undefined ? undefined : { state: v, attributes: { unit_of_measurement: '%', friendly_name: 'Softener salt' } }))[0];
check('watch: below', W('19', { below: 20 }).state === 'past' && W('20', { below: 20 }).state === 'ok');
check('watch: above', W('91', { above: 90 }).state === 'past' && W('90', { above: 90 }).state === 'ok');
check('watch: both limits, and none', W('5', { below: 10, above: 90 }).state === 'past' && W('95', { below: 10, above: 90 }).state === 'past' && W('5').state === 'ok');
check('watch: text limits, 0 and negatives', W('9', { below: '20' }).state === 'past' && W('-1', { below: 0 }).state === 'past' && W('-1', { below: '' }).state === 'ok' && W('-1', { below: null }).state === 'ok');
check('watch: not reporting', ['unavailable', 'unknown', 'full', '', undefined].every((v) => W(v, { below: 20 }).state === 'gone' && W(v).text === 'Not reporting'));
check('watch: value with its unit, name from the entity', W('61.0').text === '61%' && W('61', { name: '' }).name === 'Softener salt' && W(undefined, { name: '' }).name === 'sensor.s');
const unit = (v, u) => watchRows([{ entity: 'sensor.s' }], () => ({ state: v, attributes: u ? { unit_of_measurement: u } : {} }))[0].text;
check('watch: units and decimals', eq([unit('1.6', 'bar'), unit('4.256', '°C'), unit('12', ''), unit('0.50', 'kWh')], ['1.6 bar', '4.26°C', '12', '0.5 kWh']), [unit('1.6', 'bar'), unit('4.256', '°C'), unit('12', ''), unit('0.50', 'kWh')]);
const order = watchRows([{ name: 'A', entity: 'sensor.a', below: 1 }, { name: 'B', entity: 'sensor.b' }, { name: 'C', entity: 'sensor.c', above: 1 }], () => ({ state: '5', attributes: {} })).map((r) => r.name);
check('watch: past first, then the order given', eq(order, ['C', 'A', 'B']), order);
check('watch: no entity is skipped, and no list is no rows', watchRows([{ name: 'x' }, null], () => undefined).length === 0 && watchRows(undefined, () => undefined).length === 0);
check('watch: headline', eq(needs({ low: [['TV remote', 9]], watch: [W('12', { below: 20 }), W('unavailable', { below: 20 })] }).slice(-1), ['Salt 12%']) && needs({ low: [['TV remote', 9]], watch: [W('12', { below: 20 })] }).length === 2);

let failed = 0;
for (const [s, n, x] of results) { if (s === 'FAIL') failed++; console.log(s, n, s === 'FAIL' ? x : ''); }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
