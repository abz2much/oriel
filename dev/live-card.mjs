/* Checks how Oriel picks the live camera card (src/live-card.js): a camera's own live_card, then the Oriel-wide one,
   then WebRTC (muted) when installed, then picture-entity. Oriel always sets the camera. Usage: node dev/live-card.mjs */
import { liveCardConfig } from '../src/live-card.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const C = 'camera.front', MINE = { type: 'custom:example-camera-card', auto_live: 'timed' };

let r = liveCardConfig(C, { live_card: { type: 'picture-entity', camera_view: 'live' } }, { live_card: MINE }, true);
check('a camera\'s own live_card wins', eq(r, { cfg: { type: 'picture-entity', camera_view: 'live', entity: C }, chosen: true }), r);
r = liveCardConfig(C, {}, { live_card: MINE }, true);
check('the Oriel-wide live_card comes next', eq(r, { cfg: { ...MINE, entity: C }, chosen: true }), r);
r = liveCardConfig(C, {}, {}, true);
check('the WebRTC default starts muted', eq(r, { cfg: { type: 'custom:webrtc-camera', entity: C, muted: true }, chosen: false }), r);
r = liveCardConfig(C, undefined, undefined, false);
check('the picture-entity fallback is unchanged', eq(r, { cfg: { type: 'picture-entity', entity: C, camera_view: 'live', show_name: false, show_state: false }, chosen: false }), r);
for (const bad of ['x', ['a'], null, {}, { type: '' }, { type: 3 }]) {
  r = liveCardConfig(C, { live_card: bad }, { live_card: bad }, false);
  check('not set: ' + JSON.stringify(bad), r.chosen === false && r.cfg.type === 'picture-entity', r);
}
r = liveCardConfig(C, {}, { live_card: { ...MINE, entity: 'camera.other' } }, false);
check('the camera wins over an entity in live_card', r.cfg.entity === C, r);
const g = { live_card: { ...MINE } }; liveCardConfig(C, {}, g, false);
check('the config is not changed', eq(g, { live_card: MINE }), g);

const fails = results.filter((x) => x[0] === 'FAIL');
results.forEach((x) => console.log(x.join('  ')));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
