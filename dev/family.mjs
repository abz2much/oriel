/* Household page checks (the Today-first redesign), with the mock hass at tablet size (1280 × 800), clock Thu 10 Dec 2026
   15:45: the Today card (date, calendar key, countdown, timeline and the now line), Coming up (no today, no empty days),
   the bin drawing (due bins lifted, the banner, sizes), one or all calendars failing, the To do / Reminders tabs in every
   combination, the shopping list's calls, a change of day while open, and nothing outside its card.
   Usage: node dev/family.mjs   Exits 1 on any failure. Nothing is sent anywhere. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const full = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
const browser = await chromium.launch();
const T0 = new Date(2026, 11, 10, 15, 45).getTime();
const cfgWith = (fn) => { const c = structuredClone(full); fn(c); return c; };
const NOVA = (c) => { c.nova = { enabled: true, entities: { reminders: 'sensor.nova_reminders' } }; };
/* a calendar API that fails for the given calendars */
const failing = (ids) => `async (method, path) => { const m = /^calendars\\/([^?]+)/.exec(path); if (m && ${JSON.stringify(ids)}.includes(m[1])) { window.__api.push(path); throw new Error('down'); } return (${CALLAPI_SRC})(method, path); }`;

async function open(cfg, { w = 1280, h = 800, time = T0, api = CALLAPI_SRC } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  await page.clock.install({ time });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api }) => {
    window.__calls = []; window.__msgs = []; window.__ws = []; window.__api = [];
    const inner = eval('(' + ws + ')');
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: {}, language: 'en-GB', locale: { language: 'en-GB' }, config: { components: [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return Promise.resolve(); },
      callWS: (m) => { window.__msgs.push(m); return inner(m); }, callApi: eval('(' + api + ')') };
  }, { cfg, st: mkStates(), ws: CALLWS_SRC, api });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('family'));
  await page.waitForTimeout(800);
  return { page, errors };
}
const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => new Function('r', 'arg', 'return (' + src + ')(r, arg)')(document.querySelector('oriel-shell').shadowRoot, arg), { src: fn.toString(), arg });
const vis = (el) => !!el && !el.closest('.hide') && el.getClientRects().length > 0;
const VIS = vis.toString();

// ---- the full page, Nova off
{
  const { page, errors } = await open(full);
  const t = await sr(page, (r) => {
    const vis = (el) => !!el && !el.closest('.hide') && el.getClientRects().length > 0, q = (s) => r.querySelector(s);
    const rows = [...r.querySelectorAll('#fmLine .it')];
    const line = q('#fmNow'), lineY = line && line.getBoundingClientRect().top;
    return {
      date: [q('#fmWd').textContent, ...[...q('#fmDate').children].map((x) => x.textContent)].join(' '),
      key: vis(q('#fmKey')) ? r.querySelectorAll('#fmKey .k').length : 0,
      count: vis(q('#fmCount')) ? q('#fmCount').textContent : '',
      titles: rows.map((x) => x.querySelector('b').textContent),
      faded: rows.map((x) => parseFloat(getComputedStyle(x).opacity) <= 0.6),
      above: rows.map((x) => x.getBoundingClientRect().top < lineY),
      now: vis(line) ? line.textContent : '',
      sub: rows.map((x) => x.querySelector('small').textContent),
      dots: rows.map((x) => getComputedStyle(x.querySelector('.d')).backgroundColor),
    };
  });
  check('Today: Thursday 10 December', /Thursday/.test(t.date) && /\b10\b/.test(t.date) && /December/.test(t.date), t.date);
  check('Today: a key with the 3 calendars', t.key === 3, t.key);
  check('Today: countdown "Football practice in 2 h 15 min"', t.count === 'Football practice in 2 h 15 min', t.count);
  check('Today: timeline all-day first, then by time', JSON.stringify(t.titles) === JSON.stringify(['Alex birthday', 'School run', 'Football practice']), t.titles);
  check('Today: only the finished School run is faded', JSON.stringify(t.faded) === '[false,true,false]', t.faded);
  check('Today: the now line sits after School run and before Football', JSON.stringify(t.above) === '[true,true,false]' && /15:45/.test(t.now), [t.above, t.now]);
  check('Today: calendar names under each event', /Birthdays/.test(t.sub[0]) && /09:30 · Household/.test(t.sub[1]), t.sub);
  check('Today: dots in their calendar colours (birthday differs from household)', t.dots[0] !== t.dots[1] && t.dots[1] === t.dots[2], t.dots);

  const c = await sr(page, (r) => ({
    days: [...r.querySelectorAll('#fmComing .day')].map((d) => ({ cap: d.querySelector('.cap').textContent, ev: [...d.querySelectorAll('.ev')].map((e) => e.querySelector('.t').textContent) })),
    pill: r.querySelector('#fmComing .pill').textContent,
  }));
  const allEv = c.days.flatMap((d) => d.ev);
  check('Coming up: "7 days", tomorrow first as "Tomorrow · Fri 11"', c.pill === '7 days' && /^Tomorrow · Fri 11$/.test(c.days[0].cap), c.days.map((d) => d.cap));
  check('Coming up: nothing from today, no empty day', !allEv.some((x) => /School run|Football|Alex/.test(x)) && c.days.every((d) => d.ev.length > 0), c.days);
  check('Coming up: tomorrow has Bank holiday then Dentist', JSON.stringify(c.days[0].ev) === JSON.stringify(['Bank holiday', 'Dentist']), c.days[0].ev);

  const b = await sr(page, (r) => ({
    n: r.querySelectorAll('#fmBinArt .bin').length, due: [...r.querySelectorAll('#fmBinArt .bin.due')].map((x) => x.querySelector('.nm').textContent),
    pill: r.querySelector('#fmBinPill').textContent, words: [...r.querySelectorAll('#fmBinArt .bin .dy')].map((x) => x.textContent), svg: r.querySelectorAll('#fmBinArt .bin > svg').length,
  }));
  check('Bins: 3 drawn, Black bin due and first', b.n === 3 && b.svg === 3 && JSON.stringify(b.due) === '["Black bin"]', b);
  check('Bins: banner "Black bin out tonight", days in words', b.pill === 'Black bin out tonight' && b.words[0] === 'Tomorrow' && /Sun 13/.test(b.words[1]), b);

  const l = await sr(page, (r) => ({ tabs: [...r.querySelectorAll('#fmLists [role=tab]')].filter((x) => x.getClientRects().length).length, title: (r.querySelector('#fmLists h3') || {}).textContent, rows: r.querySelectorAll('#fmTodoBody li').length, rem: !!r.querySelector('#fmRemBody:not(.hide) .nvRr') }));
  check('Lists, Nova off: no tabs, the To do list with its title', l.tabs === 0 && l.title === 'To do' && l.rows >= 3 && !l.rem, l);

  // shopping: add, tick and Clear done send the same calls as before
  await sr(page, (r) => { const i = r.querySelector('#fmShop input'); i.value = 'Tea'; r.querySelector('#fmShop form').dispatchEvent(new Event('submit', { cancelable: true })); });
  await sr(page, (r) => r.querySelector('#fmShop .fmList li:not(.hide)').click());
  await sr(page, (r) => r.querySelector('#fmShop .lnk').click());
  await page.waitForTimeout(200);
  const calls = await page.evaluate(() => window.__calls.map((c) => c[0] + '.' + c[1]).concat(window.__msgs.filter((m) => /todo\//.test(m.type) || m.domain === 'todo').map((m) => m.type + ':' + (m.service || ''))));
  check('Shopping: add, tick and Clear done reach the to-do list', ['add_item', 'update_item', 'remove_completed_items'].every((s) => calls.some((x) => x.includes(s))), calls);

  const fit = await sr(page, (r) => {
    const out = [];
    for (const id of ['fmToday', 'fmBins', 'fmComing', 'fmShop', 'fmLists']) {
      const card = r.getElementById(id); if (!card || card.classList.contains('hide')) { out.push(id + ' hidden'); continue; }
      const cb = card.getBoundingClientRect();
      [...card.querySelectorAll('*')].filter((e) => e.getClientRects().length && !e.closest('.hide') && e.children.length === 0).forEach((e) => { const b = e.getBoundingClientRect(); if (b.bottom > cb.bottom + 1 || b.right > cb.right + 1 || b.left < cb.left - 1) out.push(id + ' ' + (e.className.baseVal ?? e.className) + ' ' + e.textContent.slice(0, 20)); });
      if (cb.bottom > 801 || cb.right > 1281) out.push(id + ' off screen');
    }
    return out;
  });
  check('1280 × 800: every card shows and nothing sticks out of its card', fit.length === 0, fit.slice(0, 6));
  check('no page errors', errors.length === 0, errors);
  await page.close();
}

// ---- later the same day: no countdown; the now line after everything
{
  const { page } = await open(full, { time: new Date(2026, 11, 10, 18, 30).getTime() });
  const t = await sr(page, (r) => ({ count: !r.querySelector('#fmCount').closest('.hide') && r.querySelector('#fmCount').getClientRects().length > 0, faded: [...r.querySelectorAll('#fmLine .it')].map((x) => parseFloat(getComputedStyle(x).opacity) <= 0.6) }));
  check('18:30: no countdown; Football (18:00–19:00) in progress is not faded', t.count === false && JSON.stringify(t.faded) === '[false,true,false]', t);
  await page.close();
}

// ---- a quiet system (no state updates): the countdown and the now line still move
{
  const { page } = await open(full);
  await page.clock.runFor(2 * 3600e3 + 20 * 60e3); /* 15:45 → 18:05, no hass update */
  await page.waitForTimeout(300);
  const q = await sr(page, (r) => ({ count: r.querySelector('#fmCount').classList.contains('hide'), now: r.querySelector('#fmNow').textContent, above: [...r.querySelectorAll('#fmLine .it')].map((x) => x.getBoundingClientRect().top < r.querySelector('#fmNow').getBoundingClientRect().top) }));
  check('quiet system: at 18:05 the countdown is gone and the now line sits after Football (in progress)', q.count === true && /18:05/.test(q.now) && JSON.stringify(q.above) === '[true,true,true]', q);
  await page.close();
}

// ---- a busy day: "+N more" hides finished events first, never the ones still to come
{
  const busy = `async (method, path) => { window.__api.push(path); const m = /^calendars\\/([^?]+)/.exec(path); if (!m || m[1] !== 'calendar.household') return []; const n = new Date(), at = (h, mi) => new Date(n.getFullYear(), n.getMonth(), n.getDate(), h, mi || 0).toISOString();
    return [[7,'Gym'],[8,'Breakfast club'],[9,'School run'],[10,'Call'],[11,'Coffee'],[12,'Lunch'],[13,'Meeting'],[14,'Pick up'],[16,'Swim'],[17,'Homework'],[18,'Football'],[19,'Dinner'],[20,'Bath'],[21,'Story']].map(([h, t]) => ({ summary: t, start: { dateTime: at(h) }, end: { dateTime: at(h, 30) } })); }`;
  const { page } = await open(cfgWith((c) => { c.family.calendars = c.family.calendars.slice(0, 1); }), { api: busy });
  const b = await sr(page, (r) => ({ shown: [...r.querySelectorAll('#fmLine .it')].filter((x) => !x.classList.contains('hide')).map((x) => x.querySelector('b').textContent), more: r.querySelector('#fmLineMore').textContent }));
  check('busy day: every event still to come that fits is shown before any finished one', b.shown.includes('Swim') && b.shown.includes('Homework') && !b.shown.includes('Gym') && /\+ ?\d+ more/.test(b.more), b);
  await page.close();
}

// ---- one calendar: no key
{
  const { page } = await open(cfgWith((c) => { c.family.calendars = c.family.calendars.slice(0, 1); }));
  const k = await sr(page, (r) => r.querySelector('#fmKey').getClientRects().length > 0 && !r.querySelector('#fmKey').closest('.hide'));
  check('one calendar: no key', k === false);
  await page.close();
}

// ---- calendars failing
{
  const { page, errors } = await open(full, { api: failing(['calendar.birthdays']) });
  const f = await sr(page, (r) => ({ note: r.querySelector('#fmCalNote').textContent, shown: r.querySelector('#fmCalNote').getClientRects().length > 0, ev: r.querySelectorAll('#fmComing .ev').length, today: [...r.querySelectorAll('#fmLine .it b')].map((x) => x.textContent) }));
  check('one calendar failing: the others still show and the note names it', f.shown && f.note === 'Birthdays not available' && f.ev > 0 && f.today.includes('Football practice') && !f.today.includes('Alex birthday'), f);
  check('one calendar failing: no page errors', errors.length === 0, errors);
  await page.close();
}
{
  const { page } = await open(full, { api: failing(['calendar.household', 'calendar.birthdays', 'calendar.public_holidays']) });
  const f = await sr(page, (r) => r.querySelector('#fmComing').textContent);
  check('all calendars failing: "Calendar not available"', /Calendar not available/.test(f), f.slice(0, 80));
  await page.close();
}

// ---- bins: two due tomorrow, and eight bins
{
  const { page } = await open(cfgWith((c) => { c.family.bins.push({ entity: 'calendar.bin_black', label: 'Glass', colour: '#3366cc' }); }));
  const b = await sr(page, (r) => ({ due: r.querySelectorAll('#fmBinArt .bin.due').length, pill: r.querySelector('#fmBinPill').textContent }));
  check('two bins due tomorrow: both lifted, the banner names both', b.due === 2 && b.pill === 'Black bin and Glass out tonight', b);
  await page.close();
}
{
  const many = Array.from({ length: 8 }, (_, i) => ({ entity: ['calendar.bin_black', 'calendar.bin_brown', 'calendar.bin_green'][i % 3], label: 'Bin ' + (i + 1), colour: ['black', 'brown', 'green'][i % 3] }));
  const { page } = await open(cfgWith((c) => { c.family.bins = many; }));
  const b = await sr(page, (r) => { const card = r.getElementById('fmBins').getBoundingClientRect(), all = [...r.querySelectorAll('#fmBinArt .bin, #fmBinArt .bn')]; return { drawn: r.querySelectorAll('#fmBinArt .bin > svg').length, tiles: r.querySelectorAll('#fmBinArt .bn').length, inside: all.every((x) => { const b = x.getBoundingClientRect(); return b.bottom <= card.bottom + 1 && b.right <= card.right + 1 && b.left >= card.left - 1; }) }; });
  check('8 bins: 6 drawn, 2 as tiles, all inside the card', b.drawn === 6 && b.tiles === 2 && b.inside, b);
  await page.close();
}

// ---- To do / Reminders tabs
{
  const { page } = await open(cfgWith(NOVA));
  const a = await sr(page, (r) => ({ tabs: [...r.querySelectorAll('#fmLists [role=tab]')].map((x) => x.textContent + ':' + x.getAttribute('aria-selected')), todo: r.querySelector('#fmTodoBody').getClientRects().length > 0, rem: r.querySelector('#fmRemBody').getClientRects().length > 0 }));
  check('both lists: two tabs, To do first and selected', JSON.stringify(a.tabs) === JSON.stringify(['To do · 3:true', 'Reminders · 2:false']) && a.todo && !a.rem, a);
  await sr(page, (r) => r.querySelector('#fmTabRem').click());
  const b = await sr(page, (r) => ({ sel: r.querySelector('#fmTabRem').getAttribute('aria-selected'), todo: r.querySelector('#fmTodoBody').getClientRects().length > 0, rem: r.querySelectorAll('#fmRemBody .nvRr').length }));
  check('tapping Reminders shows the reminders and hides To do', b.sel === 'true' && !b.todo && b.rem === 2, b);
  await page.close();
}
{
  const { page } = await open(cfgWith((c) => { NOVA(c); c.family.todo = ''; }));
  const a = await sr(page, (r) => ({ tabs: [...r.querySelectorAll('#fmLists [role=tab]')].filter((x) => x.getClientRects().length).length, title: (r.querySelector('#fmLists h3') || {}).textContent, rem: r.querySelectorAll('#fmRemBody .nvRr').length }));
  check('Reminders only: no tabs, the Reminders title', a.tabs === 0 && a.title === 'Reminders' && a.rem === 2, a);
  await page.close();
}
{
  const { page } = await open(cfgWith((c) => { c.family.todo = ''; }));
  const hidden = await sr(page, (r) => r.getElementById('fmLists').classList.contains('hide'));
  check('neither list: the card hides', hidden === true);
  await page.close();
}

// ---- a change of day while the page is open
{
  const { page, errors } = await open(full);
  await page.clock.runFor(new Date(2026, 11, 11, 0, 1) - T0); /* no state update from HA: the page's own timer moves the day */
  await page.waitForTimeout(800);
  const d = await sr(page, (r) => ({ date: [r.querySelector('#fmWd').textContent, ...[...r.querySelector('#fmDate').children].map((x) => x.textContent)].join(' '), first: (r.querySelector('#fmComing .day .cap') || {}).textContent, today: [...r.querySelectorAll('#fmLine .it b')].map((x) => x.textContent) }));
  check('after midnight: Today is Friday 11 and Coming up starts on Sat 12 (the mock calendar moves with the clock)', /Friday/.test(d.date) && /\b11\b/.test(d.date) && d.today.length > 0 && /Sat 12/.test(d.first || ''), d);
  check('after midnight: no page errors', errors.length === 0, errors);
  await page.close();
}

// ---- a smaller tablet
{
  const { page } = await open(cfgWith(NOVA), { w: 1024, h: 768 });
  const fit = await sr(page, (r) => ['fmToday', 'fmBins', 'fmComing', 'fmShop', 'fmLists'].filter((id) => { const c = r.getElementById(id), cb = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].some((e) => e.getClientRects().length && !e.closest('.hide') && !e.children.length && (e.getBoundingClientRect().bottom > cb.bottom + 1 || e.getBoundingClientRect().right > cb.right + 1)); }));
  check('1024 × 768: nothing sticks out of its card', fit.length === 0, fit);
  await page.close();
}

await browser.close();
let failed = 0;
for (const [s, n, x] of results) { if (s === 'FAIL') failed++; console.log(s, n, s === 'FAIL' ? x : ''); }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
