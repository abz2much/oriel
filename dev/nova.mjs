/* Nova page checks (layout A: the conversation and Suggestions side by side, Up next, the Nap / Shush / Lockdown
   buttons), with the mock hass at tablet size (1280 × 800) and on a phone. Nova's websocket replies are answered here.
   Usage: node dev/nova.mjs   Exits 1 on any failure. Nothing is sent anywhere. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLAPI_SRC } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full-nova.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
const browser = await chromium.launch();
const T0 = new Date(2026, 11, 10, 14, 0).getTime();
const at = (h, m) => new Date(2026, 11, 10, h, m).toISOString();
const cfgWith = (fn) => { const c = structuredClone(base); fn(c); return c; };

async function open(cfg = base, { w = 1280, h = 800, states = {}, reject = null, touch = false, nova = {}, admin = true } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  await page.clock.install({ time: T0 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  const st = mkStates(); Object.entries(states).forEach(([k, v]) => { if (v === null) delete st[k]; else st[k] = { entity_id: k, state: v[0], attributes: v[1] || {}, last_changed: new Date(T0).toISOString(), last_updated: new Date(T0).toISOString() }; });
  await page.evaluate(({ cfg, st, api, reject, nova, admin }) => {
    window.__calls = []; window.__msgs = []; window.__acts = []; window.__more = [];
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.addEventListener('hass-action', (ev) => window.__acts.push(ev.detail));
    e.addEventListener('hass-more-info', (ev) => window.__more.push(ev.detail.entityId));
    window.__hass = { states: st, services: { nova, light: {}, script: {} }, user: { is_admin: admin }, language: 'en-GB', locale: { language: 'en-GB' }, config: { components: [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return reject ? Promise.reject(reject) : Promise.resolve(); },
      callWS: (m) => { window.__msgs.push(m);
        if (m.type === 'nova/chat') return window.__hold ? new Promise(() => {}) : Promise.resolve({ ok: true, reply: 'Reply to ' + m.text });
        if (m.type === 'nova/chat_new') return window.__holdNew ? new Promise((res) => { window.__newDone = () => res({ ok: true }); }) : Promise.resolve({ ok: true });
        return Promise.resolve([]); },
      callApi: eval('(' + api + ')') };
    e.hass = window.__hass;
  }, { cfg, st, api: CALLAPI_SRC, reject, nova, admin });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('nova'));
  await page.waitForTimeout(400);
  return { page, errors };
}
const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => new Function('r', 'arg', 'return (' + src + ')(r, arg)')(document.querySelector('oriel-shell').shadowRoot, arg), { src: fn.toString(), arg });
const shown = (page, sel) => sr(page, (r, s) => { const x = r.querySelector(s); if (!x) return false; const b = x.getBoundingClientRect(); return getComputedStyle(x).display !== 'none' && getComputedStyle(x).visibility !== 'hidden' && b.width > 0 && b.height > 0; }, sel);
const box = (page, sel) => sr(page, (r, s) => { const x = r.querySelector(s); if (!x) return null; const b = x.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); }, sel);
const click = (page, sel) => sr(page, (r, s) => { const x = r.querySelector(s); if (x) x.click(); return !!x; }, sel);
const setState = (page, id, state, attrs = {}) => page.evaluate(({ id, state, attrs }) => {
  const h = window.__hass, st = Object.assign({}, h.states); st[id] = { entity_id: id, state, attributes: attrs, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() };
  window.__hass = Object.assign({}, h, { states: st }); document.querySelector('oriel-shell').hass = window.__hass; }, { id, state, attrs });
const send = async (page, text) => { await sr(page, (r, t) => { const i = r.getElementById('nvIn'); i.value = t; r.getElementById('nvForm').requestSubmit(); }, text); await page.waitForTimeout(150); };

// ---- Task 1: the conversation card
{
  const { page, errors } = await open();
  check('idle: orb, "Ask me anything", big mic, no log, no New chat',
    await shown(page, '#nvIdle') && (await sr(page, (r) => (r.querySelector('#nvIdle h1') || {}).textContent)) === 'Ask me anything'
    && (await box(page, '#nvMicBig') || [0, 0, 0])[2] >= 88 && !(await shown(page, '#nvLog')) && !(await shown(page, '#nvNew')) && !(await shown(page, '#nvMic')));
  await click(page, '#nvMicBig');
  const acts = await page.evaluate(() => window.__acts);
  check('big mic starts Assist', acts.length === 1 && acts[0].config.tap_action.action === 'assist', acts);
  const B = { chat: await box(page, '#nvChat'), sug: await box(page, '#nvSug'), next: await box(page, '#nvNext'), ctl: await box(page, '#nvCtl') };
  const near = (a, b) => a && a.every((v, i) => Math.abs(v - b[i]) <= 1);
  check("layout: the four cards sit at the spec's places at 1280 × 800",
    near(B.chat, [100, 84, 620, 692]) && near(B.sug, [736, 84, 520, 392]) && near(B.next, [736, 492, 520, 176]) && near(B.ctl, [736, 684, 520, 92]), B);
  const chip = await sr(page, (r) => ({ t: (r.querySelector('#nvSt span') || {}).textContent, dot: (r.querySelector('#nvSt i') || {}).className }));
  check('status chip: Ready with a green dot', chip.t === 'Ready' && chip.dot === 'ok', chip);
  await send(page, 'Hello there');
  const c = await sr(page, (r) => ({ me: r.querySelectorAll('#nvLog .m.me').length, all: r.querySelectorAll('#nvLog .m').length, last: (r.querySelector('#nvLog .m:last-child') || {}).textContent }));
  const msgs = await page.evaluate(() => window.__msgs.filter((m) => m.type.startsWith('nova/')));
  check('typing sends nova/chat and shows the chat', msgs.some((m) => m.type === 'nova/chat' && m.text === 'Hello there') && !(await shown(page, '#nvIdle'))
    && c.me === 1 && c.all === 2 && c.last === 'Reply to Hello there' && await shown(page, '#nvNew') && await shown(page, '#nvMic'), { c, msgs });
  await click(page, '#nvNew'); await page.waitForTimeout(150);
  check('New chat goes back to idle', (await page.evaluate(() => window.__msgs.some((m) => m.type === 'nova/chat_new'))) && await shown(page, '#nvIdle')
    && (await sr(page, (r) => r.querySelectorAll('#nvLog .m').length)) === 0);
  await page.evaluate(() => { window.__hold = true; });
  await send(page, 'Slow one');
  check('New chat is disabled while a reply is pending', await sr(page, (r) => r.getElementById('nvNew').disabled === true));
  check('Task 1: no page errors', errors.length === 0, errors);
  await page.close();
}

// ---- Task 2: Suggestions and Up next
const OLD_NOVA = { suggestion_accept: {}, suggestion_dismiss: {} }; /* before 10.0.0, which removed suggestion_accept */
const SUG3 = { 'sensor.nova_suggestions': ['3', { suggestions: [{ id: 'a', text: 'Turn the hall light off at night' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }] }] };
const BRIEF = (c) => { c.nova.entities.briefing = 'sensor.nova_briefing'; };
{
  const { page, errors } = await open(cfgWith(BRIEF), { states: Object.assign({}, SUG3, { 'sensor.nova_briefing': [at(7, 0), { text: 'Line one.\nLine two.' }] }), nova: OLD_NOVA });
  const s = await sr(page, (r) => ({ rows: r.querySelectorAll('#nvSl .nvSr').length, n: r.getElementById('nvSn').textContent, sc: r.getElementById('nvSc').textContent }));
  await sr(page, (r) => r.querySelector('#nvSl .nvSr .nvB.yes').click()); await page.waitForTimeout(100);
  const calls = await page.evaluate(() => window.__calls);
  check('suggestions: three rows with Yes and No, badge 3', s.rows === 3 && s.n === '3' && await shown(page, '#nvSn') && s.sc === 'Nova is waiting for you'
    && calls.some((c) => c[0] === 'nova' && c[1] === 'suggestion_accept' && c[2].suggestion_id === 'a'), { s, calls });
  const yn = await sr(page, (r) => { const [y, n] = r.querySelectorAll('#nvSl .nvSr .nvB'); return [getComputedStyle(y).backgroundImage, getComputedStyle(n).backgroundImage]; });
  check('suggestions: Yes is the accent button, No is plain', /gradient/.test(yn[0]) && !/gradient/.test(yn[1]), yn);
  check('energy note at the bottom of Suggestions', await shown(page, '#nvEn') && /Battery will be full/.test(await sr(page, (r) => r.getElementById('nvEn').textContent)));
  const rem = await sr(page, (r) => ({ t: r.querySelector('#nvRemR .tx span').textContent, s: r.querySelector('#nvRemR .tx small').textContent }));
  check('next reminder row: label, when, "1 more in 24 h"', rem.t === 'Put the bins out' && /weekly · 1 more in 24 h$/.test(rem.s) && await shown(page, '#nvRall'), rem);
  await click(page, '#nvRall'); await page.waitForTimeout(80);
  const sh = await sr(page, (r) => ({ t: r.getElementById('nvShT').textContent, rows: r.querySelectorAll('#nvShB .nvRr').length }));
  check('All opens the list sheet with 2 rows', await shown(page, '#nvSheet') && sh.t === 'Reminders' && sh.rows === 2, sh);
  await sr(page, (r) => r.getElementById('nvSheet').click()); await page.waitForTimeout(60);
  check('sheet closes on the backdrop', !(await shown(page, '#nvSheet')));
  const br = await sr(page, (r) => ({ t: r.querySelector('#nvBrR .tx span').textContent, s: r.querySelector('#nvBrR .tx small').textContent }));
  check('briefing row: "Briefing · <when>" and its first line', br.t === 'Briefing · 07:00' && br.s === 'Line one.', br);
  await sr(page, (r) => r.querySelector('#nvBrR .tx').click()); await page.waitForTimeout(60);
  const bt = await sr(page, (r) => ({ t: r.getElementById('nvShT').textContent, b: r.getElementById('nvShB').textContent }));
  check('tapping the briefing opens its full text', await shown(page, '#nvSheet') && bt.t === 'Briefing' && bt.b === 'Line one.\nLine two.', bt);
  await click(page, '#nvShX'); await page.waitForTimeout(60);
  check('sheet closes on Close', !(await shown(page, '#nvSheet')));
  await click(page, '#nvBp'); await page.waitForTimeout(60);
  check('Play calls nova.briefing', (await page.evaluate(() => window.__calls)).some((c) => c[1] === 'briefing'));
  check('Task 2: no page errors', errors.length === 0, errors);
  await page.close();
}
// ---- Nova 10 has no suggestion_accept: the button opens Nova's own page instead
{
  const NEW = { suggestion_dismiss: {} };
  const run = async (o) => {
    const { page, errors } = await open(base, Object.assign({ states: SUG3 }, o));
    await page.evaluate(() => { window.__path = []; history.pushState = (a, b, u) => { window.__path.push(u); }; });
    const label = () => sr(page, (r) => [...r.querySelectorAll('#nvSl .nvSr .nvB.yes')].map((b) => b.textContent).join());
    const first = await label(); await sr(page, (r) => r.querySelector('#nvSl .nvSr .nvB.yes').click()); await page.waitForTimeout(120);
    const v = await page.evaluate(() => ({ calls: window.__calls.slice(), path: window.__path }));
    v.label = first; v.text = await sr(page, (r) => r.getElementById('nvSl').textContent + '|' + r.getElementById('nvToast').textContent);
    await sr(page, (r) => r.querySelectorAll('#nvSl .nvSr .nvB')[3].click()); await page.waitForTimeout(120);
    v.no = await page.evaluate(() => window.__calls[window.__calls.length - 1]);
    await page.evaluate((nova) => { const h = window.__hass; window.__hass = Object.assign({}, h, { services: Object.assign({}, h.services, { nova }) }); document.querySelector('oriel-shell').hass = window.__hass; }, o.nova === NEW ? OLD_NOVA : NEW); await page.waitForTimeout(80);
    v.after = await label(); v.errors = errors; await page.close(); return v;
  };
  const [adm, usr, old] = await Promise.all([run({ nova: NEW }), run({ nova: NEW, admin: false }), run({ nova: OLD_NOVA })]);
  const dis = JSON.stringify(['nova', 'suggestion_dismiss', { suggestion_id: 'b' }]);
  check("Nova 10: Review opens Nova's Needs you page, sends nothing and claims nothing", adm.label === 'Review,Review,Review' && adm.path.join() === '/nova/needs-you' && !adm.calls.length && !/approved/i.test(adm.text), adm);
  check('Nova 10: someone who is not an admin is told to ask one', usr.label === 'Review,Review,Review' && !usr.path.length && !usr.calls.length && /Ask an admin to approve this.*\|Ask an admin to approve this/.test(usr.text), usr);
  check('Nova before 10: Yes still approves', old.label === 'Yes,Yes,Yes' && old.calls.length === 1 && old.calls[0][1] === 'suggestion_accept' && !old.path.length, old);
  check('No dismisses, on both', [adm, usr, old].every((v) => JSON.stringify(v.no) === dis), [adm.no, old.no]);
  check('the button changes when Nova is updated while the page is open', adm.after === 'Yes,Yes,Yes' && old.after === 'Review,Review,Review', [adm.after, old.after]);
  check('Review button: no page errors', [adm, usr, old].every((v) => !v.errors.length), [adm.errors, usr.errors, old.errors]);
}
{
  const { page } = await open(base, { states: { 'sensor.nova_suggestions': ['0', { suggestions: [] }], 'sensor.nova_reminders': ['0', { reminders: [] }], 'sensor.nova_energy_note': ['', {}] } });
  const e = await sr(page, (r) => ({ sl: r.getElementById('nvSl').textContent, rem: r.querySelector('#nvRemR .tx').textContent, br: r.querySelector('#nvBrR .tx').textContent }));
  check('suggestions: none waiting', /Nothing waiting/.test(e.sl) && !(await shown(page, '#nvSn')), e);
  check('energy note hidden when empty', !(await shown(page, '#nvEn')));
  check('no reminders: "Nothing due", no All button', e.rem === 'Nothing dueAsk Nova to remind you' && !(await shown(page, '#nvRall')), e);
  check('no briefing entity: "No briefing yet", Play still there', e.br === 'No briefing yetTap Play for one now.' && await shown(page, '#nvBp'), e);
  await page.close();
}
{
  const { page } = await open(base, { states: SUG3, reject: { code: 'unauthorized', message: 'Unauthorized' }, nova: OLD_NOVA });
  await sr(page, (r) => r.querySelector('#nvSl .nvSr .nvB.yes').click()); await page.waitForTimeout(150);
  const note = await sr(page, (r) => (r.querySelector('#nvSl .nvSr .tx small') || {}).textContent);
  check('suggestions: admin-only error shows under the row', note === 'Ask an admin to approve this', note);
  await page.close();
}

// ---- Task 3: Nap, Shush and Lockdown
const ENTS = (c) => Object.assign(c.nova.entities, { nap_ends: 'sensor.nova_nap_ends', quiet: 'binary_sensor.nova_quiet', lockdown: 'binary_sensor.nova_lockdown' });
const txt = (page, id) => sr(page, (r, i) => ({ t: r.querySelector('#' + i + ' span').textContent, s: r.querySelector('#' + i + ' small').textContent, act: r.getElementById(i).classList.contains('act'), on: r.getElementById(i).classList.contains('on') }), id);
const choose = (page, n) => sr(page, (r, n) => { const b = r.querySelectorAll('#nvShB button')[n]; if (b) b.click(); return b ? b.textContent : null; }, n);
{
  const { page, errors } = await open(cfgWith(ENTS), { states: { 'binary_sensor.nova_quiet': ['off', { until: null }], 'binary_sensor.nova_lockdown': ['off', {}] } });
  const n0 = await txt(page, 'nvNap'), s0 = await txt(page, 'nvShh'), l0 = await txt(page, 'nvLk');
  check('controls at rest: Nap "30 · 60 min", Shush "1 hour · until I say", Lockdown Off', n0.t === 'Nap' && n0.s === '30 · 60 min' && !n0.act && s0.t === 'Shush' && s0.s === '1 hour · until I say' && l0.s === 'Off', { n0, s0, l0 });
  await click(page, '#nvNap'); await page.waitForTimeout(60);
  const nb = await sr(page, (r) => ({ t: r.getElementById('nvShT').textContent, b: [...r.querySelectorAll('#nvShB button')].map((x) => x.textContent) }));
  const c30 = await choose(page, 0); await page.waitForTimeout(80);
  let calls = await page.evaluate(() => window.__calls);
  check('Nap opens 30 and 60; 30 calls nova.nap {duration_minutes:30} and the sheet closes', nb.t === 'Nap for how long?' && nb.b.join('|') === '30 minutes|60 minutes' && c30
    && calls.some((c) => c[1] === 'nap' && c[2].duration_minutes === 30) && !(await shown(page, '#nvSheet')), { nb, calls });
  await click(page, '#nvShh'); await page.waitForTimeout(60);
  const sb = await sr(page, (r) => [...r.querySelectorAll('#nvShB button')].map((x) => x.textContent));
  await choose(page, 0); await page.waitForTimeout(60); await click(page, '#nvShh'); await page.waitForTimeout(60); await choose(page, 1); await page.waitForTimeout(60);
  calls = (await page.evaluate(() => window.__calls)).filter((c) => c[1] === 'shush');
  check('Shush opens 1 hour and Until I say; calls shush {all:true,minutes:60} / {all:true}', sb.join('|') === '1 hour|Until I say'
    && calls.length === 2 && calls[0][2].all === true && calls[0][2].minutes === 60 && calls[1][2].all === true && calls[1][2].minutes === undefined, { sb, calls });
  await click(page, '#nvLk'); await page.waitForTimeout(60); await page.waitForTimeout(450); await click(page, '#nvCok'); await page.waitForTimeout(60);
  check('Lockdown: tap opens the confirm; Confirm calls lockdown {state:on}', (await page.evaluate(() => window.__calls)).some((c) => c[1] === 'lockdown' && c[2].state === 'on'));
  await setState(page, 'binary_sensor.nova_lockdown', 'on'); await page.waitForTimeout(60);
  const l1 = await txt(page, 'nvLk');
  check('lockdown on: button red, small text On', l1.on && l1.s === 'On', l1);
  await setState(page, 'sensor.nova_status', 'napping'); await setState(page, 'sensor.nova_nap_ends', at(15, 30)); await page.waitForTimeout(60);
  const n1 = await txt(page, 'nvNap');
  check('napping: Nap reads "Napping" and "until 15:30", amber', n1.t === 'Napping' && n1.s === 'until 15:30' && n1.act, n1);
  await click(page, '#nvNap'); await page.waitForTimeout(60);
  check('napping: a tap opens the same choice', await shown(page, '#nvSheet') && (await sr(page, (r) => r.querySelectorAll('#nvShB button').length)) === 2);
  await setState(page, 'sensor.nova_status', 'unavailable'); await page.waitForTimeout(80);
  const off = await sr(page, (r) => ['nvNap', 'nvShh', 'nvLk', 'nvBp', 'nvRall'].map((i) => r.getElementById(i).disabled));
  check('offline while a sheet is open: the sheet closes, every control disabled, cover shown', !(await shown(page, '#nvSheet')) && off.every(Boolean) && await shown(page, '#nvOff'), off);
  check('Task 3: no page errors', errors.length === 0, errors);
  await page.close();
}
{
  const { page } = await open(cfgWith(ENTS), { states: { 'sensor.nova_status': ['napping', {}], 'sensor.nova_nap_ends': null, 'binary_sensor.nova_quiet': ['on', { until: at(15, 0) }], 'binary_sensor.nova_lockdown': null } });
  const n = await txt(page, 'nvNap'), q = await txt(page, 'nvShh'), l = await txt(page, 'nvLk');
  check('napping with nap_ends missing: "Napping", no time, no "Invalid"', n.t === 'Napping' && n.s === '' , n);
  check('quiet on: Shush reads "Unshush" with "quiet until 15:00", amber', q.t === 'Unshush' && q.s === 'quiet until 15:00' && q.act, q);
  check('no lockdown entity: small text "–"', l.s === '–', l);
  await click(page, '#nvShh'); await page.waitForTimeout(60);
  const calls = await page.evaluate(() => window.__calls);
  check('quiet on: one tap calls nova.unshush {}', calls.length === 1 && calls[0][1] === 'unshush' && Object.keys(calls[0][2]).length === 0 && !(await shown(page, '#nvSheet')), calls);
  await page.close();
}

// ---- Task 4: phone
{
  const { page, errors } = await open(cfgWith((c) => { ENTS(c); c.general.theme = 'plum-dusk'; }), { w: 390, h: 844, states: SUG3 });
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('nova')); await page.waitForTimeout(400);
  const o = await sr(page, (r) => { const W = r.host.clientWidth; const q = (id) => r.getElementById(id).getBoundingClientRect();
    const ids = ['nvChat', 'nvSug', 'nvNext', 'nvCtl']; return { tops: ids.map((i) => Math.round(q(i).top)), lefts: ids.map((i) => Math.round(q(i).left)), rights: ids.map((i) => Math.round(q(i).right)), W,
      wide: [...r.querySelectorAll('#nvWrap *')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && b.right > W + 1; }).map((x) => x.id || x.className).slice(0, 5) }; });
  check('phone 390 × 844: one column in order chat, suggestions, next, controls, nothing wider than the screen',
    o.tops.every((t, i) => i === 0 || t > o.tops[i - 1]) && new Set(o.lefts).size === 1 && o.rights.every((x) => x <= o.W) && o.wide.length === 0, o);
  await click(page, '#nvNap'); await page.waitForTimeout(120);
  const sh = await sr(page, (r) => { const p = r.querySelector('#nvSheet .pn').getBoundingClientRect(); return { parent: r.getElementById('nvSheet').parentNode.id, bottom: Math.round(innerHeight - p.bottom), w: Math.round(p.width) }; });
  const sb = await sr(page, (r) => { const b = r.querySelector('#nvShB button'), n = r.getElementById('nvNap'), c = getComputedStyle(b); return { radius: c.borderTopLeftRadius, style: c.borderTopStyle, color: c.color, ink: getComputedStyle(n).color }; });
  check('phone: the sheet buttons keep the page button look (rounded, thin border, theme ink)', sb.radius === '22px' && sb.style === 'solid' && sb.color === sb.ink, sb);
  check('phone: the Nap sheet is a bottom sheet over the whole screen', sh.parent !== 'nvWrap' && sh.bottom < 120 && sh.w >= 340, sh);
  check('Task 4: no page errors', errors.length === 0, errors);
  await page.close();
}

// ---- deferred minors (0.15.2)
{
  const { page, errors } = await open(cfgWith(BRIEF), { states: { 'sensor.nova_briefing': [at(7, 0), { text: 'Line one.\nLine two.' }] } });
  // 1. New chat is busy until Nova answers: nothing can be sent into the conversation it is about to clear
  await send(page, 'hello');
  await page.evaluate(() => { window.__holdNew = true; });
  await click(page, '#nvNew'); await page.waitForTimeout(80);
  const dis = await sr(page, (r) => [r.getElementById('nvSend').disabled, r.getElementById('nvNew').disabled]);
  await send(page, 'lost?');
  const sentDuring = await page.evaluate(() => window.__msgs.filter((m) => m.type === 'nova/chat').length);
  await page.evaluate(() => window.__newDone()); await page.waitForTimeout(80);
  const after = await sr(page, (r) => [r.getElementById('nvSend').disabled, r.getElementById('nvNew').disabled]);
  check('New chat: Send and New chat stay disabled until Nova answers, and nothing is sent meanwhile', dis.every(Boolean) && sentDuring === 1 && after.every((x) => !x), { dis, sentDuring, after });
  // 2. an open sheet follows the sensors
  const R = (n) => ({ reminders: Array.from({ length: n }, (_, i) => ({ label: 'R' + i, time: at(15 + i, 0) })) });
  await setState(page, 'sensor.nova_reminders', String(2), R(2)); await page.waitForTimeout(80);
  await click(page, '#nvRall'); await page.waitForTimeout(80);
  const focusRem = await sr(page, (r) => (r.activeElement || {}).id);
  const dlg = await sr(page, (r) => { const d = r.querySelector('#nvSheet .pn'); return { lab: d.getAttribute('aria-labelledby'), t: r.getElementById(d.getAttribute('aria-labelledby') || 'x') ? r.getElementById(d.getAttribute('aria-labelledby')).textContent : null }; });
  await setState(page, 'sensor.nova_reminders', String(3), R(3)); await page.waitForTimeout(80);
  check('open reminders sheet: a new reminder shows without reopening', (await sr(page, (r) => r.querySelectorAll('#nvShB .nvRr').length)) === 3);
  // 3. the sheet takes focus, is named by its title, and gives focus back
  check('sheet: focus moves to Close, and the dialog is named by its title', focusRem === 'nvShX' && dlg.lab === 'nvShT' && dlg.t === 'Reminders', { focusRem, dlg });
  await click(page, '#nvShX'); await page.waitForTimeout(80);
  check('sheet: closing gives focus back to the button that opened it', (await sr(page, (r) => (r.activeElement || {}).id)) === 'nvRall');
  await sr(page, (r) => r.querySelector('#nvBrR .tx').click()); await page.waitForTimeout(80);
  await setState(page, 'sensor.nova_briefing', at(8, 0), { text: 'New briefing.' }); await page.waitForTimeout(80);
  check('open briefing sheet: a new briefing replaces the text', (await sr(page, (r) => r.getElementById('nvShB').textContent)) === 'New briefing.');
  await setState(page, 'sensor.nova_briefing', at(8, 0), { text: '' }); await page.waitForTimeout(80);
  check('open briefing sheet: it closes when the briefing goes', !(await shown(page, '#nvSheet')));
  const noBr = await sr(page, (r) => { const x = r.querySelector('#nvBrR .tx'); return { tab: x.getAttribute('tabindex'), role: x.getAttribute('role'), cur: getComputedStyle(x).cursor }; });
  check('briefing row with no briefing: not a button, not in the tab order, no pointer', noBr.tab === null && noBr.role === null && noBr.cur !== 'pointer', noBr);
  await setState(page, 'sensor.nova_briefing', at(9, 0), { text: 'Back.' }); await page.waitForTimeout(80);
  const yesBr = await sr(page, (r) => { const x = r.querySelector('#nvBrR .tx'); return { tab: x.getAttribute('tabindex'), role: x.getAttribute('role'), cur: getComputedStyle(x).cursor }; });
  check('briefing row with a briefing: a button in the tab order, with a pointer', yesBr.tab === '0' && yesBr.role === 'button' && yesBr.cur === 'pointer', yesBr);
  await sr(page, (r) => r.querySelector('#nvBrR .tx').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))); await page.waitForTimeout(80);
  check('briefing row: Enter opens the briefing', await shown(page, '#nvSheet') && (await sr(page, (r) => r.getElementById('nvShB').textContent)) === 'Back.');
  check('minors: no page errors', errors.length === 0, errors);
  await page.close();
}
// 4. phone: a long briefing scrolls with a finger, and the sheet stays open
{
  const long = Array.from({ length: 80 }, (_, i) => 'Briefing line ' + (i + 1) + '.').join('\n');
  const { page, errors } = await open(cfgWith(BRIEF), { w: 390, h: 844, touch: true, states: { 'sensor.nova_briefing': [at(7, 0), { text: long }] } });
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('nova')); await page.waitForTimeout(400);
  await sr(page, (r) => r.querySelector('#nvBrR .tx').click()); await page.waitForTimeout(200);
  const b = await box(page, '#nvShB');
  const scr = () => sr(page, (r) => Math.max(r.getElementById('nvShB').scrollTop, r.querySelector('#nvSheet .pn').scrollTop));
  const cdp = await page.context().newCDPSession(page), x = b[0] + b[2] / 2, y0 = b[1] + b[3] - 30;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - i * 25 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(300);
  const up = await scr();
  check('phone: a swipe up on a long briefing scrolls it', up > 50, { up });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: b[1] + 30 }] });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: b[1] + 30 + i * 25 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(300);
  check('phone: a swipe down inside a scrolled briefing scrolls back, and the sheet stays open', await shown(page, '#nvSheet') && (await scr()) < up, { up, now: await scr() });
  check('phone minors: no page errors', errors.length === 0, errors);
  await page.close();
}

await browser.close();
let failed = 0;
for (const [s, n, x] of results) { if (s === 'FAIL') failed++; console.log(s, n, x ? '· ' + x.slice(0, 400) : ''); }
console.log(failed ? failed + ' failed' : 'all ' + results.length + ' passed');
process.exit(failed ? 1 : 0);
