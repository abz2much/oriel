/* Living room page checks (the "room on top, TV below" redesign), with the mock hass at tablet size (1280 × 800):
   layout, app badges, the running app, the equaliser, the streamer switch, many apps, a small config, the pop-ups
   (doors, blinds, tune, the player) and when the player opens by itself.
   Usage: node dev/living.mjs   (BUNDLE=path to test another bundle)   Exits 1 on any failure. Nothing is sent anywhere. */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';
import { badgeInk } from '../src/pages/living-data.js';
import { THEMES } from '../src/theme/themes.js';

const bundle = fs.readFileSync(process.env.BUNDLE || 'dist/oriel.js', 'utf8');
const full = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
const browser = await chromium.launch();
const iso = (ms) => new Date(ms).toISOString();
const E = (id, state, attributes) => ({ [id]: { entity_id: id, state: String(state), attributes: attributes || {}, last_changed: iso(Date.now() - 3600e3), last_updated: iso(Date.now() - 3600e3) } });

/* two streamers behind a selector, 12 apps (two with their own icon), a speaker with night sound */
const APPS = [['Stremio', '#7b3fe4'], ['Netflix', '#e50914'], ['Prime Video', '#1aa3ff'], ['YouTube', '#ff0033'], ['Apple TV', '#555555'], ['Disney+', '#113ccf'],
  ['Live TV', '#2b6f62'], ['Spotify', '#1db954'], ['NOW', '#ffd400'], ['Peacock', '#222222']].map(([name, colour], i) => ({ name, colour, package: 'com.example.app' + i }))
  .concat([{ name: 'Google TV', icon: 'home', send_home: true, package: 'com.example.home' }, { name: 'Close all', icon: 'close', close_all: true }]);
const base = () => {
  const c = structuredClone(full);
  c.living.streamers = { selector: 'input_select.tv_remote', devices: [
    { name: 'Google TV', option: 'Google TV', media_player: 'media_player.streamer', remote: 'remote.streamer', launch: 'android' },
    { name: 'Shield', option: 'Shield', media_player: 'media_player.shield', remote: 'remote.shield', launch: 'android' }] };
  c.living.apps = structuredClone(APPS);
  c.living.speaker.night_sound = 'switch.night_sound';
  return c;
};
const IDLE = Object.assign({}, E('input_select.tv_remote', 'Google TV', { options: ['Google TV', 'Shield'] }),
  E('media_player.streamer', 'idle', { friendly_name: 'Google TV' }), E('remote.streamer', 'on', { current_activity: 'com.google.android.tvlauncher' }),
  E('media_player.shield', 'off', { friendly_name: 'Shield' }), E('remote.shield', 'off', {}),
  E('media_player.tv', 'on', { friendly_name: 'TV', source: 'HDMI 1' }), E('switch.night_sound', 'on', {}),
  E('media_player.living_room_speaker', 'on', { friendly_name: 'Speaker', volume_level: 0.24, is_volume_muted: false }));
const PLAYING = { state: 'playing', attrs: { app_id: 'com.example.app0', app_name: 'Stremio' } };

async function open(cfg, extra, { w = 1280, h = 800, motion = false, page: goPage = 'living' } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  if (!motion) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  const st = Object.assign(mkStates(), IDLE, extra || {});
  await page.evaluate(({ cfg, st, ws, api }) => {
    window.__calls = []; window.__more = []; window.__msgs = []; window.__ws = []; window.__api = [];
    const inner = eval('(' + ws + ')');
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.addEventListener('hass-more-info', (ev) => window.__more.push(ev.detail.entityId));
    e.hass = { states: st, services: {}, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return Promise.resolve(); }, callWS: (m) => inner(m), callApi: eval('(' + api + ')') };
  }, { cfg, st, ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.waitForTimeout(300);
  await page.evaluate((k) => document.querySelector('oriel-shell')._setPage(k), goPage);
  await page.waitForTimeout(500);
  return { page, errors };
}
const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => new Function('r', 'arg', 'return (' + src + ')(r, arg)')(document.querySelector('oriel-shell').shadowRoot, arg), { src: fn.toString(), arg });
const setState = async (page, id, state, attrs) => { await page.evaluate(({ id, state, attrs, lc }) => {
  const e = document.querySelector('oriel-shell'), st = Object.assign({}, e.hass.states), old = st[id] || { entity_id: id, attributes: {} };
  st[id] = Object.assign({}, old, { state, attributes: Object.assign({}, old.attributes, attrs || {}), last_changed: lc, last_updated: lc });
  e.hass = Object.assign({}, e.hass, { states: st });
}, { id, state, attrs, lc: iso(Date.now()) }); await page.waitForTimeout(250); };
const click = async (page, sel, i = 0) => { const b = await sr(page, (r, a) => { const e = r.querySelectorAll(a.sel)[a.i]; if (!e) return null; const x = e.getBoundingClientRect(); return { x: x.left + x.width / 2, y: x.top + x.height / 2 }; }, { sel, i }); if (b) await page.mouse.click(b.x, b.y); await page.waitForTimeout(200); return !!b; };
const shown = (page, id) => sr(page, (r, id) => { const e = r.getElementById(id); return !!e && e.classList.contains('show') && getComputedStyle(e).display !== 'none'; }, id);
const calls = (page) => page.evaluate(() => window.__calls);
const box = (page, id) => sr(page, (r, id) => { const e = r.getElementById(id); if (!e || e.classList.contains('hide')) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }, id);
const near = (a, b) => !!a && a.every((v, i) => Math.abs(v - b[i]) <= 4);

// ---- 1. layout
{
  const { page, errors } = await open(base());
  const g = { band: await box(page, 'lrBand'), watch: await box(page, 'lrWatch'), ctl: await box(page, 'lrControl') };
  check('layout: band, Watch and Control at the mockup positions', near(g.band, [100, 84, 1156, 190]) && near(g.watch, [100, 286, 712, 490]) && near(g.ctl, [824, 286, 432, 490]), g);
  const sc = await sr(page, (r) => { const e = r.getElementById('lrScroll'); return [e.scrollHeight, e.clientHeight]; });
  check('layout: the page does not scroll at 1280 × 800', sc[0] <= sc[1], sc);
  const old = await sr(page, (r) => ['lrHero', 'lrOpen', 'lrBlinds', 'lrLights', 'lrScenes', 'lrApps'].filter((id) => r.getElementById(id)));
  check('layout: the old cards are gone', old.length === 0, old);
  const ins = await sr(page, (r) => [...r.querySelectorAll('#lrBand *, #lrWatch *, #lrControl *')].filter((e) => {
    if (e.closest('svg') || e.closest('.hide') || !e.getClientRects().length) return false;
    const b = e.getBoundingClientRect(), card = e.closest('.abs').getBoundingClientRect();
    return b.width && (b.right > card.right + 1 || b.bottom > card.bottom + 1 || b.left < card.left - 1);
  }).map((e) => e.id || e.className).slice(0, 5));
  check('layout: nothing sticks out of its card', ins.length === 0, ins);
  // badges
  const ap = await sr(page, (r) => [...r.querySelectorAll('#lrAg .at')].map((b) => { const d = b.querySelector('.bd'), cs = getComputedStyle(d); return { t: d.textContent, svg: !!d.querySelector('svg'), bg: cs.backgroundColor, ink: cs.color, top: Math.round(b.getBoundingClientRect().top) }; }));
  const rows = [...new Set(ap.map((a) => a.top))];
  check('apps: 12 tiles, 6 to a row', ap.length === 12 && rows.length === 2 && ap.filter((a) => a.top === rows[0]).length === 6, ap.map((a) => a.top));
  check('apps: badges show the first letter in the app colour; own icons stay', ap[0].t === 'S' && ap[0].bg === 'rgb(123, 63, 228)' && ap[1].t === 'N' && ap[10].svg && ap[11].svg, ap.slice(0, 2).concat(ap.slice(10)));
  const hex = (rgb) => '#' + rgb.match(/\d+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('');
  const bad = ap.slice(0, 10).filter((a, i) => hex(a.ink) !== badgeInk(APPS[i].colour)).map((a) => a.t + ' ' + a.ink);
  check('apps: badge ink is the readable one for each colour (dark on yellow, white on purple)', bad.length === 0 && hex(ap[8].ink) === '#1b1b1b', bad);
  const pc = await calls(page);
  check('load: no errors and no service calls', errors.length === 0 && pc.length === 0, errors.concat(pc.map(String)));
  // the streamer switch sits in the Watch header and selects
  const sw = await sr(page, (r) => [...r.querySelectorAll('#lrDv button')].map((b) => [b.textContent, b.getAttribute('aria-pressed')]));
  await click(page, '#lrDv button', 1);
  const sel = (await calls(page)).filter((c) => c[0] === 'input_select');
  check('streamer switch: Google TV pressed; tapping Shield selects it', JSON.stringify(sw) === JSON.stringify([['Google TV', 'true'], ['Shield', 'false']]) && sel.length === 1 && sel[0][2].option === 'Shield', [sw, sel]);
  await page.close();
}

// ---- 2. the running app and the equaliser
{
  const { page, errors } = await open(base(), {}, { motion: true });
  const read = () => sr(page, (r) => ({ on: [...r.querySelectorAll('#lrAg .at.on')].map((b) => b.querySelector('.n').textContent), tag: [...r.querySelectorAll('#lrAg .at .tag')].map((t) => getComputedStyle(t).display), noTag: !r.querySelector('#lrAg .at.stop .tag'),
    eq: getComputedStyle(r.querySelector('#lrEq i')).animationName, eqShown: getComputedStyle(r.getElementById('lrEq')).display !== 'none', title: r.getElementById('lrNowT').textContent, ap: r.getElementById('lrAp').textContent }));
  const a = await read();
  check('now playing, idle: no app glows, no equaliser, "Nothing running"', a.on.length === 0 && !a.eqShown && a.title === 'Nothing running', a);
  await setState(page, 'media_player.streamer', PLAYING.state, PLAYING.attrs);
  await sr(page, (r) => { const p = r.getElementById('lrNp'); if (p) p.classList.remove('show'); });
  const b = await read();
  check('now playing: Stremio glows and says Playing, only Stremio; Close all has no Playing tag', JSON.stringify(b.on) === '["Stremio"]' && b.tag.filter((d) => d !== 'none').length === 1 && b.tag[0] !== 'none' && b.noTag, b);
  check('now playing: the card shows the app badge and name', b.title === 'Stremio' && b.ap === 'S', b);
  check('now playing: the equaliser moves while playing', b.eqShown && b.eq === 'lrEq', b);
  await setState(page, 'media_player.streamer', 'paused');
  const c = await read();
  check('now playing: no equaliser when paused', !c.eqShown, c);
  check('now playing: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 2b. app pictures: tile, now playing and the pop-up; a broken one keeps the letter
{
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const k = base(); k.living.apps[0].picture = PNG; k.living.apps[1].picture = 'data:image/png;base64,AAAA'; k.living.apps[2].picture = 'media-source://media_source/local/a.png'; k.living.apps[10].picture = PNG;
  const { page, errors } = await open(k);
  await page.evaluate(({ k, PNG }) => { const e = document.querySelector('oriel-shell'), ws = e.hass.callWS; window.__res = [];
    e.hass = Object.assign({}, e.hass, { callWS: (m) => (m.type === 'media_source/resolve_media' ? (window.__res.push(m.media_content_id), Promise.resolve({ url: PNG, mime_type: 'image/png' })) : ws(m)) });
    e.setConfig(k); e._setPage('living'); }, { k, PNG });
  await page.waitForTimeout(500);
  const tiles = await sr(page, (r) => [...r.querySelectorAll('#lrAg .at')].map((b) => { const d = b.querySelector('.bd'), i = d.querySelector('img'), a = d.getBoundingClientRect(), c = i && i.getBoundingClientRect();
    return { t: d.textContent, svg: !!d.querySelector('svg'), img: !!i, full: !!i && Math.abs(c.width - a.width) < 1 && Math.abs(c.height - a.height) < 1, fit: i && getComputedStyle(i).objectFit, bg: getComputedStyle(d).backgroundColor, name: b.querySelector('.n').textContent }; }));
  check('picture: fills the badge, whole, on the app colour, and replaces the letter', tiles[0].img && tiles[0].full && tiles[0].fit === 'contain' && tiles[0].t === '' && tiles[0].bg === 'rgb(123, 63, 228)' && tiles[0].name === 'Stremio', tiles[0]);
  check('picture: replaces an icon too', tiles[10].img && !tiles[10].svg, tiles[10]);
  check('picture: a broken one leaves the letter', !tiles[1].img && tiles[1].t === 'N', tiles[1]);
  check('picture: a media ID is resolved by Home Assistant', tiles[2].img && tiles[2].t === '' && (await page.evaluate(() => window.__res[0])) === 'media-source://media_source/local/a.png', tiles[2]);
  check('picture: an app without one is unchanged', !tiles[3].img && tiles[3].t === 'Y', tiles[3]);
  const badges = () => sr(page, (r) => ['lrAp', 'lrNpArt'].map((id) => { const e = r.getElementById(id); return [e.querySelectorAll('img').length, e.textContent, !!e.querySelector('svg')]; }));
  await setState(page, 'media_player.streamer', PLAYING.state, PLAYING.attrs);
  const run = await badges();
  check('picture: shows in now playing and the pop-up', JSON.stringify(run) === '[[1,"",false],[1,"",false]]', run);
  await setState(page, 'media_player.streamer', 'playing', { entity_picture: PNG + '#art' });
  const art = await sr(page, (r) => [...r.querySelectorAll('#lrNpArt img')].map((i) => [i.src.endsWith('#art'), getComputedStyle(i).objectFit]));
  check('picture: artwork from the player covers it in the pop-up', JSON.stringify(art) === '[[false,"contain"],[true,"cover"]]', art);
  await setState(page, 'media_player.streamer', 'playing', { app_id: 'com.example.app3', app_name: 'YouTube', entity_picture: '' });
  const next = await badges();
  check('picture: the next app without one gets its letter back', JSON.stringify(next) === '[[0,"Y",false],[0,"Y",false]]', next);
  check('picture: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 2c. the open app decides: a paused song left over from another app is ignored
{
  const { page, errors } = await open(base());
  const read = () => sr(page, (r) => { const on = r.querySelectorAll('#lrAg .at.on'); return { on: [...on].map((b) => b.querySelector('.n').textContent + ':' + b.querySelector('.tag').textContent), title: r.getElementById('lrNowT').textContent, sub: r.getElementById('lrNowS').textContent, pop: r.getElementById('lrNpT').textContent, artist: r.getElementById('lrNpA').textContent, art: !!r.querySelector('#lrNpArt .art'), bar: !r.getElementById('lrNpBar').classList.contains('hide') }; });
  const SONG = { app_id: 'CC1', app_name: 'Spotify', media_title: 'Old Song', media_artist: 'A Band', media_duration: 200, media_position: 1, entity_picture: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' };
  await setState(page, 'remote.streamer', 'on', { current_activity: 'com.example.app0' });
  await setState(page, 'media_player.streamer', 'paused', SONG);
  const a = await read();
  check('open app: a paused song from another app gives no title, artist, artwork, progress or "Paused"', a.title === 'Stremio' && a.pop === 'Stremio' && a.artist === '' && !a.art && !a.bar && a.sub.startsWith('Google TV · Open'), a);
  check('open app: its tile says Open', JSON.stringify(a.on) === '["Stremio:Open"]', a.on);
  await setState(page, 'remote.streamer', 'on', { current_activity: 'com.example.launcher' });
  const h = await read();
  check('home screen: the left-over song is ignored there too', h.title === 'Nothing running' && h.on.length === 0 && h.sub.startsWith('Google TV · Idle'), h);
  await setState(page, 'remote.streamer', 'on', { current_activity: 'com.example.app7' });
  const s = await read();
  check('open app: with Spotify open, its own paused song shows, and the tile says Paused', s.title === 'Old Song' && s.artist === 'A Band' && s.art && s.bar && s.sub.startsWith('Spotify · Google TV · Paused') && JSON.stringify(s.on) === '["Spotify:Paused"]', s);
  await setState(page, 'media_player.streamer', 'playing');
  check('open app: the tile says Playing when the player says so', JSON.stringify((await read()).on) === '["Spotify:Playing"]');
  await setState(page, 'media_player.streamer', 'off', { app_id: undefined, app_name: undefined, media_title: undefined });
  await setState(page, 'remote.streamer', 'on', { current_activity: 'com.example.app5' });
  const d = await read();
  check('open app: with the player off but an app open, the tile says Open', JSON.stringify(d.on) === '["Disney+:Open"]' && d.sub.startsWith('Google TV · Open'), d);
  check('open app: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 3. many apps with long names; a small config
{
  const k = base(); k.living.apps = Array.from({ length: 15 }, (_, i) => ({ name: 'A very long application name number ' + (i + 1), colour: '#335577', package: 'com.example.x' + i }));
  const { page, errors } = await open(k);
  const o = await sr(page, (r) => { const s = r.getElementById('lrScroll'), g = r.getElementById('lrAg'), n = r.querySelector('#lrAg .n');
    return { page: s.scrollHeight <= s.clientHeight, grid: g.scrollHeight > g.clientHeight, ell: n.scrollWidth > n.clientWidth, out: [...r.querySelectorAll('#lrAg .n')].some((x) => x.getBoundingClientRect().right > x.closest('.at').getBoundingClientRect().right + 1) }; });
  check('15 apps, long names: the page stays still, the apps grid scrolls, names ellipsise inside their tiles', o.page && o.grid && o.ell && !o.out && errors.length === 0, [o, errors]);
  await page.close();
  const tvOnly = structuredClone(full); tvOnly.living = { tv: { media_player: 'media_player.tv' }, openings: [], scenes: [], lights: [], apps: [], streamers: { devices: [] } };
  const t = await open(tvOnly);
  const v = await sr(t.page, (r) => ({ band: !r.getElementById('lrBand').classList.contains('hide'), sg: r.getElementById('lrSg').classList.contains('hide'), lights: r.getElementById('lrLrow').classList.contains('hide'),
    now: !r.getElementById('lrNow').classList.contains('hide'), ctl: r.getElementById('lrControl').classList.contains('hide'), apps: r.getElementById('lrAg').classList.contains('hide') }));
  check('a TV-only config: band with the title, the now playing card with TV power, no Control, no scenes, lights or apps, no errors', v.band && v.sg && v.lights && v.now && v.ctl && v.apps && t.errors.length === 0, [v, t.errors]);
  await t.page.close();
}

// ---- 4. pop-ups: doors, blinds, tune
{
  const { page, errors } = await open(base(), E('binary_sensor.patio_door', 'on', { friendly_name: 'Patio door' }));
  await click(page, '#lrOpenChip');
  check('doors chip says "1 open" and opens the doors pop-up', await shown(page, 'lrDoors') && (await sr(page, (r) => r.getElementById('lrOpenChip').textContent)) === '1 open');
  await click(page, '#lrOg .ot', 1);
  check('doors pop-up: a tile opens its more-info', (await page.evaluate(() => window.__more)).includes('binary_sensor.patio_door'));
  await click(page, '#lrDoors .x');
  check('doors pop-up: × closes it and focus goes back to the chip', !(await shown(page, 'lrDoors')) && (await sr(page, (r) => r.activeElement && r.activeElement.id)) === 'lrOpenChip');
  await click(page, '#lrBlindsChip'); await click(page, '#lrBg button', 0);
  const bc = (await calls(page)).filter((c) => c[0] === 'cover');
  check('blinds chip opens the blinds pop-up; Open calls cover.open_cover', await shown(page, 'lrBlindsPop') && bc.length === 1 && bc[0][1] === 'open_cover' && bc[0][2].entity_id === 'cover.lounge_blinds', bc);
  await page.mouse.click(30, 30); await page.waitForTimeout(150);
  check('blinds pop-up: a tap outside closes it', !(await shown(page, 'lrBlindsPop')));
  await click(page, '#lrLgrid .tune', 0); await click(page, '#lrPb button', 2);
  const lc = (await calls(page)).filter((c) => c[0] === 'light');
  check('tune: the button opens the tune pop-up; 50% calls light.turn_on with brightness_pct 50', await shown(page, 'lrPanel') && lc.length === 1 && lc[0][1] === 'turn_on' && lc[0][2].brightness_pct === 50, lc);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('tune: Escape closes it', !(await shown(page, 'lrPanel')));
  check('pop-ups: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 5. the player pop-up
{
  const sp = { state: 'playing', attrs: { app_id: 'com.example.app7', app_name: 'Spotify', media_title: 'A song', media_artist: 'A band', entity_picture: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221%22 height=%221%22/%3E', media_duration: 200, media_position: 50, media_position_updated_at: iso(Date.now()) } };
  const { page, errors } = await open(base(), E('media_player.streamer', sp.state, sp.attrs));
  check('arriving while something plays: no pop-up', !(await shown(page, 'lrNp')));
  await click(page, '#lrNow');
  const o = await sr(page, (r) => ({ t: r.getElementById('lrNpT').textContent, a: r.getElementById('lrNpA').textContent, img: !!r.querySelector('#lrNpArt img'), bar: !r.getElementById('lrNpBar').classList.contains('hide'), card: r.getElementById('lrNowT').textContent }));
  check('tapping now playing opens the player with title, artist, art and progress', (await shown(page, 'lrNp')) && o.t === 'A song' && o.a === 'A band' && o.img && o.bar && o.card === 'A song', o);
  await click(page, '#lrNpPp'); await click(page, '#lrNpNext');
  const mc = (await calls(page)).filter((c) => c[0] === 'media_player' && c[2].entity_id === 'media_player.streamer').map((c) => c[1]);
  check('player: play-pause and next go to the selected streamer', JSON.stringify(mc) === '["media_play_pause","media_next_track"]', mc);
  await click(page, '#lrNpRem');
  check('player: Remote closes it and focuses the d-pad', !(await shown(page, 'lrNp')) && (await sr(page, (r) => !!r.activeElement && r.activeElement.closest('#lrDpad') !== null)));
  check('player: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 6. the player opens by itself
{
  const { page, errors } = await open(base());
  await setState(page, 'media_player.streamer', PLAYING.state, PLAYING.attrs);
  check('auto: idle → playing on Living opens the player', await shown(page, 'lrNp'));
  await click(page, '#lrNp .x');
  await setState(page, 'media_player.streamer', 'paused'); await setState(page, 'media_player.streamer', 'playing');
  check('auto: after closing, pause and play again keeps it shut', !(await shown(page, 'lrNp')));
  await setState(page, 'media_player.streamer', 'off'); await setState(page, 'media_player.streamer', 'playing');
  check('auto: off → playing opens it again', await shown(page, 'lrNp'));
  await click(page, '#lrNp .x');
  await setState(page, 'media_player.streamer', 'idle');
  await click(page, '#lrOpenChip');
  await setState(page, 'media_player.streamer', 'playing');
  check('auto: never covers another pop-up', !(await shown(page, 'lrNp')) && (await shown(page, 'lrDoors')));
  await click(page, '#lrDoors .x');
  await setState(page, 'media_player.streamer', 'idle');
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('home')); await page.waitForTimeout(150);
  await setState(page, 'media_player.streamer', 'playing');
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('living')); await page.waitForTimeout(250);
  check('auto: playback that started on another page does not pop up on arrival', !(await shown(page, 'lrNp')));
  await setState(page, 'media_player.streamer', 'playing'); await sr(page, (r) => r.getElementById('lrNp').classList.remove('show'));
  await setState(page, 'media_player.streamer', 'unavailable'); await setState(page, 'media_player.streamer', 'playing');
  check('auto: after closing, a drop-out (unavailable) and back does not reopen it', !(await shown(page, 'lrNp')));
  await setState(page, 'media_player.streamer', 'idle'); await setState(page, 'media_player.shield', 'playing', { app_id: 'com.example.app1' });
  await click(page, '#lrDv button', 1);
  check('auto: switching to a streamer that is already playing does not open it', !(await shown(page, 'lrNp')));
  await setState(page, 'input_select.tv_remote', 'Shield'); await setState(page, 'media_player.shield', 'paused'); await setState(page, 'media_player.shield', 'off'); await setState(page, 'media_player.shield', 'playing');
  check('auto: then a new playback on that streamer opens it', await shown(page, 'lrNp'));
  check('auto: no errors', errors.length === 0, errors);
  await page.close();
  // a stale app on an off streamer
  const s = await open(base(), Object.assign({}, E('media_player.streamer', 'off', { app_id: 'com.example.app0', app_name: 'Stremio' }), E('remote.streamer', 'off', { current_activity: 'com.example.app0' })));
  await setState(s.page, 'media_player.streamer', 'off', { app_id: 'com.example.app0' });
  const v = await sr(s.page, (r) => ({ on: r.querySelectorAll('#lrAg .at.on').length, play: r.getElementById('lrNow').classList.contains('play'), pop: r.getElementById('lrNp').classList.contains('show') }));
  check('a stale app_id on an off streamer: nothing glows, no equaliser, no pop-up', v.on === 0 && !v.play && !v.pop, v);
  await s.page.close();
}

// ---- 7. review fixes: scenes remember being on, open doors in amber, mute shows its state
{
  const T = Date.now(), at = (ms) => ({ last_changed: iso(ms), last_updated: iso(ms) });
  const ids = ['light.living_room_ceiling', 'light.living_room_lamp'];
  const sc = Object.assign({}, { 'scene.relax': Object.assign({ entity_id: 'scene.relax', state: iso(T - 60e3), attributes: { entity_id: ids, friendly_name: 'Relax' } }, at(T - 60e3)) },
    { 'light.living_room_ceiling': Object.assign({ entity_id: ids[0], state: 'on', attributes: { brightness: 200 } }, at(T - 59e3)), 'light.living_room_lamp': Object.assign({ entity_id: ids[1], state: 'off', attributes: {} }, at(T - 58e3)) });
  const { page, errors } = await open(base(), sc);
  const on = () => sr(page, (r) => [...r.querySelectorAll('#lrSg .sc')].map((b) => b.classList.contains('on')));
  check('scene: Relax, run a minute ago and untouched since, shows on after a reload', JSON.stringify(await on()) === '[true,false]', await on());
  await setState(page, 'light.living_room_ceiling', 'on', { brightness: 90 });
  check('scene: a manual change to one of its lights turns it off', JSON.stringify(await on()) === '[false,false]', await on());
  check('scene checks: no errors', errors.length === 0, errors);
  const mute = () => sr(page, (r) => r.getElementById('lrMuteS').textContent);
  const m1 = await mute(); await setState(page, 'media_player.living_room_speaker', 'on', { is_volume_muted: true }); const m2 = await mute();
  check('mute tile says On, then Muted', m1 === 'On' && m2 === 'Muted', [m1, m2]);
  await page.close();
  for (const theme of ['classic', 'midnight-signal']) {
    const c = base(); c.general = Object.assign({}, c.general, { theme });
    const o = await open(c, E('binary_sensor.patio_door', 'on', {}));
    const v = await sr(o.page, (r) => { const e = r.host || document.querySelector('oriel-shell'); return { dark: document.querySelector('oriel-shell')._dark, chip: getComputedStyle(r.getElementById('lrOpenChip')).backgroundColor }; });
    const want = v.dark ? 'rgb(240, 162, 74)' : 'rgb(210, 122, 18)';
    check(`open door chip is the Security amber (${theme}, ${v.dark ? 'dark' : 'light'})`, v.chip === want, v);
    await o.page.close();
  }
}

// ---- 8. phone: one column in order; every pop-up is a bottom sheet
{
  const { page, errors } = await open(base(), {}, { w: 390, h: 844 });
  const ORDER = ['lrChips', 'lrSg', 'lrLrow', 'lrNow', 'lrAg', 'lrHdRow', 'lrDpad', 'lrSound'];
  const o = await sr(page, (r, ORDER) => ({ tops: ORDER.map((id) => Math.round(r.getElementById(id).getBoundingClientRect().top)),
    wide: [...r.querySelectorAll('#lrScroll *')].filter((e) => { if (e.closest('#lrChips') || e.closest('svg') || !e.getClientRects().length) return false; const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1; }).map((e) => e.id || e.className).slice(0, 4),
    art: getComputedStyle(r.getElementById('lrArt')).display }), ORDER);
  check('phone: chips, scenes, lights, now playing, apps, TV row, remote, speaker in that order', o.tops.every((v, i) => i === 0 || v > o.tops[i - 1]), o.tops);
  check('phone: nothing wider than the screen, drawing hidden', o.wide.length === 0 && o.art === 'none', o);
  for (const [id, how] of [['lrDoors', '#lrOpenChip'], ['lrBlindsPop', '#lrBlindsChip'], ['lrPanel', '#lrLgrid .tune'], ['lrNp', '#lrNow']]) {
    await sr(page, (r, how) => { r.getElementById('pages').scrollTop = 0; r.querySelector(how).scrollIntoView({ block: 'center' }); }, how);
    await click(page, how);
    const g = await sr(page, (r, id) => { const e = r.getElementById(id), pn = e && e.querySelector('.pn'); if (!pn) return null; const b = pn.getBoundingClientRect(); return { show: e.classList.contains('show'), parent: e.parentNode.id, l: Math.round(b.left), r: Math.round(innerWidth - b.right), bottom: Math.round(innerHeight - b.bottom), top: Math.round(b.top) }; }, id);
    check(`phone: ${id} opens as a sheet at the bottom of the screen`, !!g && g.show && g.parent === 'screen' && g.l >= 8 && g.r >= 8 && g.bottom >= 8 && g.bottom <= 60 && g.top >= 0, g);
    await click(page, '#' + id + ' .x');
    check(`phone: ${id} closes with ×`, !(await shown(page, id)));
  }
  check('phone: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 10. small fixes after the review: standby is not running, one Escape handler, the now playing card for screen readers
{
  const { page, errors } = await open(base(), Object.assign({}, E('media_player.streamer', 'standby', { app_id: 'com.example.app0' }), E('remote.streamer', 'off', {})));
  check('a streamer in standby with an old app_id: no app glows', (await sr(page, (r) => r.querySelectorAll('#lrAg .at.on').length)) === 0);
  const a = await sr(page, (r) => { const n = r.getElementById('lrNow'), b = r.getElementById('lrNowB');
    return { role: n.getAttribute('role'), label: n.getAttribute('aria-label'), b: !!b && b.tagName === 'BUTTON', pop: b && b.getAttribute('aria-haspopup'), text: b && b.textContent.replace(/\s+/g, ' ').trim(), nested: [...r.querySelectorAll('#lrNow button button, #lrNow [role=button] button')].length }; });
  check('now playing card: not a button itself; a real button holds the title and status and says it opens a dialog; no button inside a button', !a.role && !a.label && a.b && a.pop === 'dialog' && /Nothing running/.test(a.text) && a.nested === 0, a);
  await click(page, '#lrNow');
  check('now playing card: a tap still opens the player', await shown(page, 'lrNp'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  // window keydown handlers added by the page: none, however pop-ups are opened, closed or the card rebuilt
  await page.evaluate(() => { window.__kd = 0; const add = window.addEventListener, rem = window.removeEventListener;
    window.addEventListener = function (t, f, o) { if (t === 'keydown') window.__kd++; return add.call(this, t, f, o); };
    window.removeEventListener = function (t, f, o) { if (t === 'keydown') window.__kd--; return rem.call(this, t, f, o); }; });
  await click(page, '#lrOpenChip'); await sr(page, (r) => r.getElementById('lrDoors').classList.remove('show'));
  await click(page, '#lrBlindsChip');
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'); e.setConfig(JSON.parse(JSON.stringify(e._raw))); });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('living')); await page.waitForTimeout(300);
  await click(page, '#lrOpenChip'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  const kd = await page.evaluate(() => window.__kd);
  check('Escape: no window handler left behind, and it still closes a pop-up after the card is rebuilt', kd <= 0 && !(await shown(page, 'lrDoors')), { kd, errors });
  check('small fixes: no errors', errors.length === 0, errors);
  await page.close();
}

// ---- 9. every theme: text 4.5:1 (big text 3:1) against what is under it, with something playing, a door open, the player open
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const LU = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = LU(a), y = LU(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const pixels = (page, pts) => page.screenshot().then((png) => page.evaluate(async ({ png, pts }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  return pts.map((p) => { const d = g.getImageData(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3).data; const s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } return s.map((v) => v / 9); });
}, { png: png.toString('base64'), pts }));
const measure = async (page, scope, TEXT) => {
  const boxes = await sr(page, (r, a) => a.TEXT.flatMap((sel) => [...r.querySelectorAll(a.scope + ' ' + sel)].filter((e) => e.offsetWidth && e.textContent.trim() && !e.closest('.hide')).slice(0, 3).map((e) => {
    const b = e.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(e); const tb = [...rg.getClientRects()].find((q) => q.width > 2) || b;
    return { sel, x: tb.left + Math.min(4, tb.width / 2), y: tb.top + tb.height / 2, c: getComputedStyle(e).color.match(/[\d.]+/g).map(Number), big: parseFloat(getComputedStyle(e).fontSize) >= 24 };
  })), { scope, TEXT });
  await sr(page, (r, scope) => { const s = document.createElement('style'); s.id = '__h'; s.textContent = scope + ' *{color:transparent!important;text-shadow:none!important}'; r.appendChild(s); }, scope);
  const bg = await pixels(page, boxes);
  await sr(page, (r) => r.getElementById('__h').remove());
  return boxes.map((b, i) => { const a = b.c[3] ?? 1, fg = [0, 1, 2].map((j) => b.c[j] * a + bg[i][j] * (1 - a)); return [b.sel, ratio(fg, bg[i]), b.big]; });
};
{
  const PAGE_TEXT = ['#lrTitle', '#lrChips .chip span', '.sc span', '.lt .nm span', '.lt .nm small', '#lrAllOff', '.hd > span', '.hd small', '.lrdv button span', '#lrNowT', '#lrNowS', '.at .bd', '.at .n', '.at .tag', '.hdmi button', '.lrmm small', '#lrDpad .ok', '#lrRbtn button', '#lrVv', '.pillb', '.pillb small', '#lrFmt'];
  const POP_TEXT = ['.ph > span', '#lrNpDev', '#lrNpT', '#lrNpA', '#lrNpVv', '.bot > button'];
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const c = base(); c.general = Object.assign({}, c.general, { theme: id });
    const { page } = await open(c, Object.assign({}, E('binary_sensor.patio_door', 'on', {}), E('media_player.streamer', PLAYING.state, PLAYING.attrs)));
    await sr(page, (r) => r.getElementById('lrNp').classList.remove('show'));
    (await measure(page, '#lrScroll', PAGE_TEXT)).forEach(([sel, cr, big]) => { if (cr < (big ? 3 : 4.5)) low.push(`${id} ${sel} ${cr.toFixed(2)}`); });
    await page.evaluate(() => document.querySelector('oriel-shell')._lvPop('lrNp', true)); await page.waitForTimeout(200);
    (await measure(page, '#lrNp', POP_TEXT)).forEach(([sel, cr, big]) => { if (cr < (big ? 3 : 4.5)) low.push(`${id} player ${sel} ${cr.toFixed(2)}`); });
    await page.close();
  }
  check(`contrast in all ${Object.keys(THEMES).length} themes: text 4.5:1, big text 3:1`, low.length === 0, low);
}

// ---- wide screens: the canvas widens past 1280 (a 16:10 tablet with Home Assistant's header shows about 1376), and the cards fill it
{
  const wide = () => { const c = base(); c.living.tv.inputs = [1, 2, 3, 4].map((i) => ({ label: 'HDMI ' + i, script: 'script.tv_hdmi_' + i, source: 'HDMI ' + i }));
    c.living.movie_mode = { flag: 'input_boolean.movie_mode', start: 'script.movie_on', stop: 'script.movie_off' }; return c; };
  const edges = (page) => sr(page, (r) => { const b = (s) => { const e = r.querySelector(s); if (!e || !e.getClientRects().length) return null; const x = e.getBoundingClientRect(); return { l: Math.round(x.left), t: Math.round(x.top), r: Math.round(x.right), b: Math.round(x.bottom), h: Math.round(x.height) }; };
    const tiles = [...r.querySelectorAll('#lrAg .at')].map((e) => e.getBoundingClientRect()), btns = [...r.querySelectorAll('#lrRbtn button')].map((e) => e.getBoundingClientRect());
    return { band: b('#lrBand'), watch: b('#lrWatch'), ctl: b('#lrControl'), hdmi: b('#lrHdRow'), sound: b('#lrSound'), dpad: b('#lrDpad .round'),
      tileB: tiles.length ? Math.round(Math.max(...tiles.map((x) => x.bottom))) : null, tileH: tiles.length ? Math.round(tiles[0].height) : null,
      btnB: btns.length ? Math.round(Math.max(...btns.map((x) => x.bottom))) : null, btnH: btns.length ? Math.round(Math.max(...btns.map((x) => x.height))) : null }; });
  for (const w of [1376, 1700]) {
    const { page, errors } = await open(wide(), {}, { w });
    const g = await edges(page);
    check(`wide ${w}: the room band reaches the right edge, level with the Remote card`, g.band.l === 100 && Math.abs(g.band.r - g.ctl.r) <= 2 && Math.abs(g.ctl.r - (w - 24)) <= 2, g);
    check(`wide ${w}: Watch takes the spare width, 12 px from Remote`, g.watch.l === 100 && Math.abs(g.ctl.l - g.watch.r - 12) <= 2 && g.ctl.r - g.ctl.l === 432, g);
    check(`wide ${w}: the app tiles fill Watch down to the HDMI row`, g.hdmi.t - g.tileB <= 14 && g.tileH <= 136, g);
    check(`wide ${w}: the remote fills Remote down to the speaker card`, g.sound.t - g.btnB <= 20 /* the 72 px cap leaves a few px */ && g.btnH <= 72 && g.dpad.h === 72, g);
    const ins = await sr(page, (r) => [...r.querySelectorAll('#lrBand *, #lrWatch *, #lrControl *')].filter((e) => {
      if (e.closest('svg') || e.closest('.hide') || !e.getClientRects().length) return false;
      const b = e.getBoundingClientRect(), card = e.closest('.abs').getBoundingClientRect();
      return b.width && (b.right > card.right + 1 || b.bottom > card.bottom + 1 || b.left < card.left - 1);
    }).map((e) => e.id || e.className).slice(0, 5));
    check(`wide ${w}: nothing sticks out of its card; no errors`, ins.length === 0 && errors.length === 0, ins.concat(errors));
    for (const id of ['lrDoors', 'lrBlindsPop', 'lrPanel', 'lrNp']) {
      await sr(page, (r, id) => r.getElementById(id).classList.add('show'), id);
      const p = await sr(page, (r, id) => { const o = r.getElementById(id).getBoundingClientRect(), n = r.querySelector('#' + id + ' .pn').getBoundingClientRect(); return { l: Math.round(o.left), r: Math.round(o.right), t: Math.round(o.top), b: Math.round(o.bottom), mid: Math.round((n.left + n.right) / 2) }; }, id);
      check(`wide ${w}: the ${id} pop-up dims the whole screen and sits in the middle`, p.l === 0 && p.r === w && p.t === 0 && p.b === 800 && Math.abs(p.mid - w / 2) <= 2, p);
      await sr(page, (r, id) => r.getElementById(id).classList.remove('show'), id);
    }
    await page.close();
  }
  { // with no speaker the remote buttons keep their size
    const c = wide(); delete c.living.speaker;
    const { page } = await open(c, {}, { w: 1376 }); const g = await edges(page);
    check('wide, no speaker: the remote buttons stay at most 72 px tall', g.btnH <= 72 && g.dpad.h === 72 && !g.sound, g); await page.close();
  }
  { // with no remote the speaker card stays at the bottom of its card
    const c = wide(); c.living.streamers.devices.forEach((d) => delete d.remote);
    const { page } = await open(c, {}, { w: 1376 }); const g = await edges(page);
    check('wide, no remote: the speaker card stays at the bottom', Math.abs(g.ctl.b - g.sound.b - 14) <= 2, g); await page.close();
  }
  { // with nothing to watch the Remote card stays on the left
    const c = wide(); delete c.living.tv; delete c.living.streamers; c.living.apps = []; delete c.living.movie_mode;
    const { page } = await open(c, {}, { w: 1376 }); const g = await edges(page);
    check('wide, no Watch: the speaker card sits on the left, the band still fills', !g.watch && g.ctl.l === 100 && Math.abs(g.band.r - (1376 - 24)) <= 2, g); await page.close();
  }
  { // with no Remote card Watch takes the whole row
    const c = wide(); c.living.streamers.devices.forEach((d) => delete d.remote); delete c.living.speaker;
    const { page } = await open(c, {}, { w: 1376 }); const g = await edges(page);
    check('wide, no Remote card: Watch fills the row', !g.ctl && g.watch.l === 100 && Math.abs(g.watch.r - (1376 - 24)) <= 2, g); await page.close();
  }
  { // the phone keeps its own sizes
    const { page } = await open(wide(), {}, { w: 390, h: 844 }); const g = await edges(page);
    check('phone: app tiles 96 px, remote buttons 56 px, d-pad 64 px (unchanged)', g.tileH === 96 && g.btnH === 56 && g.dpad.h === 64, g); await page.close();
  }
  { // the vacuum confirm dims the whole screen too
    const { page } = await open(wide(), {}, { w: 1376, page: 'vacuum' });
    await sr(page, (r) => r.getElementById('vcConf').classList.add('show'));
    const p = await sr(page, (r) => { const o = r.getElementById('vcConf').getBoundingClientRect(), n = r.querySelector('#vcConf .pn').getBoundingClientRect(); return { l: Math.round(o.left), r: Math.round(o.right), mid: Math.round((n.left + n.right) / 2) }; });
    check('wide 1376: the vacuum confirm dims the whole screen and sits in the middle', p.l === 0 && p.r === 1376 && Math.abs(p.mid - 688) <= 2, p); await page.close();
  }
}

await browser.close();
const fails = results.filter((r) => r[0] === 'FAIL');
results.forEach((r) => (r[0] === 'FAIL' ? console.log(r.join('  ')) : null));
console.log(`${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
