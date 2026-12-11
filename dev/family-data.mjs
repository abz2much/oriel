/* Checks the Household page's pure logic (src/pages/family-data.js): finished events, today's timeline and where the
   "now" line goes, the countdown, the next seven days, which bins are due and the banner words, bin sizes and failed
   calendars; and the bin drawing (src/pages/family-art.js). Usage: node dev/family-data.mjs. Exits 1 on a failure. */
import {
  isFinished, todayTimeline, countdown, inWords, comingDays, binDue, binPill, binSize, failedCalendars,
} from '../src/pages/family-data.js';
import { binSvg } from '../src/pages/family-art.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const now = new Date(2026, 11, 10, 15, 45); /* Thursday 10 Dec 2026, 15:45 */
const at = (d, h, m = 0) => new Date(2026, 11, 10 + d, h, m);
const day = (d) => new Date(2026, 11, 10 + d);
const timed = (title, s, e, ci = 0) => ({ allDay: false, start: s, end: e || s, title, ci, cal: 'C' + ci });
const allday = (title, d0, d1, ci = 0) => ({ allDay: true, start: day(d0), end: day(d1), title, ci, cal: 'C' + ci });

// ---- isFinished
check('isFinished: 09:30–10:00 today is finished', isFinished(timed('a', at(0, 9, 30), at(0, 10)), now) === true);
check('isFinished: 15:00–16:00 (in progress) is not', isFinished(timed('a', at(0, 15), at(0, 16)), now) === false);
check('isFinished: 18:00 with no end is not', isFinished(timed('a', at(0, 18)), now) === false);
check('isFinished: all-day today is not', isFinished(allday('a', 0, 1), now) === false);

// ---- todayTimeline
const today = [timed('Football', at(0, 18)), timed('Call', at(0, 15), at(0, 16)), allday('Birthday', 0, 1, 1), timed('School run', at(0, 9, 30), at(0, 10), 2), timed('Dentist', at(1, 10))];
const tl = todayTimeline(today, now);
check('todayTimeline: all-day first, then timed by start; tomorrow left out', eq(tl.items.map((x) => x.e.title), ['Birthday', 'School run', 'Call', 'Football']), tl.items.map((x) => x.e.title));
check('todayTimeline: only finished events are past', eq(tl.items.map((x) => x.past), [false, true, false, false]), tl.items.map((x) => x.past));
check('todayTimeline: the now line goes after everything that started (the in-progress Call sits above it)', tl.nowAt === 3, tl.nowAt);
check('todayTimeline: a multi-day all-day event covering today is in', todayTimeline([allday('Holiday', -1, 2)], now).items.length === 1);
check('todayTimeline: nothing today → no items, nowAt 0', eq(todayTimeline([], now), { items: [], nowAt: 0 }));
check('todayTimeline: everything still to come → nowAt after the all-day ones', todayTimeline([allday('B', 0, 1), timed('F', at(0, 18))], now).nowAt === 1);

// ---- countdown and words
check('countdown: next timed event today that has not started', eq(countdown(today, now), { title: 'Football', mins: 135 }), countdown(today, now));
check('countdown: none left today → null', countdown(today, at(0, 18, 30)) === null);
check('countdown: all-day only → null', countdown([allday('B', 0, 1)], now) === null);
check('countdown: rounds part minutes up', countdown([timed('X', new Date(2026, 11, 10, 15, 50, 30))], now).mins === 6);
check('inWords(45) = "in 45 min"', inWords(45) === 'in 45 min', inWords(45));
check('inWords(120) = "in 2 h"', inWords(120) === 'in 2 h', inWords(120));
check('inWords(135) = "in 2 h 15 min"', inWords(135) === 'in 2 h 15 min', inWords(135));

// ---- comingDays
const ahead = [allday('Holiday', 1, 4), timed('Dentist', at(1, 10)), allday('Party', 1, 2), timed('Far', at(8, 9)), timed('Swim', at(6, 15, 30)), timed('Today thing', at(0, 18)), timed('Boiler', at(6, 8))];
const cd = comingDays(ahead, now);
check('comingDays: days with events only, in order', eq(cd.map((x) => x.d), [1, 6]), cd.map((x) => x.d));
check('comingDays: a Fri–Sun event shows once, on its first day', cd.flatMap((x) => x.ev).filter((x) => x.e.title === 'Holiday').length === 1 && cd[0].ev.some((x) => x.e.title === 'Holiday'));
check('comingDays: inside a day, all-day first (by title), then by start', eq(cd[0].ev.map((x) => x.e.title), ['Holiday', 'Party', 'Dentist']), cd[0].ev.map((x) => x.e.title));
check('comingDays: day 6 sorted by start', eq(cd[1].ev.map((x) => x.e.title), ['Boiler', 'Swim']), cd[1].ev.map((x) => x.e.title));
check('comingDays: today and beyond 7 days left out', !cd.flatMap((x) => x.ev).some((x) => /Today thing|Far/.test(x.e.title)));
check('comingDays: date is the day', cd[0].date.getDate() === 11 && cd[1].date.getDate() === 16);
check('comingDays: an event that began yesterday and runs on shows on day 1', comingDays([allday('Trip', -1, 3)], now).map((x) => x.d).join() === '1');

// ---- bins
check('binDue([1, 3, null, 0])', eq(binDue([1, 3, null, 0]), { today: [3], tomorrow: [0] }), binDue([1, 3, null, 0]));
const L = ['Black bin', 'Green bin', 'Brown bin'];
check('binPill: one tomorrow', binPill({ today: [], tomorrow: [0] }, L) === 'Black bin out tonight', binPill({ today: [], tomorrow: [0] }, L));
check('binPill: two tomorrow', binPill({ today: [], tomorrow: [0, 1] }, L) === 'Black bin and Green bin out tonight', binPill({ today: [], tomorrow: [0, 1] }, L));
check('binPill: three tomorrow', binPill({ today: [], tomorrow: [0, 1, 2] }, L) === 'Black bin, Green bin and Brown bin out tonight', binPill({ today: [], tomorrow: [0, 1, 2] }, L));
check('binPill: one today', binPill({ today: [0], tomorrow: [] }, L) === 'Black bin out today', binPill({ today: [0], tomorrow: [] }, L));
check('binPill: tomorrow wins over today', binPill({ today: [2], tomorrow: [0] }, L) === 'Black bin out tonight');
check('binPill: none → empty', binPill({ today: [], tomorrow: [] }, L) === '');
check('binSize(3)', eq(binSize(3), { size: 'l', drawn: 3 }), binSize(3));
check('binSize(5)', eq(binSize(5), { size: 'm', drawn: 5 }), binSize(5));
check('binSize(8)', eq(binSize(8), { size: 's', drawn: 6 }), binSize(8));

// ---- failed calendars
check('failedCalendars: one of three', eq(failedCalendars([[], null, []], ['A', 'B', 'C']), { all: false, names: ['B'] }));
check('failedCalendars: all', eq(failedCalendars([null, null], ['A', 'B']), { all: true, names: ['A', 'B'] }));
check('failedCalendars: none', eq(failedCalendars([[], []], ['A', 'B']), { all: false, names: [] }));
check('failedCalendars: no calendars', eq(failedCalendars([], []), { all: false, names: [] }));

// ---- bin drawing
const g = binSvg({ colour: '#3f7a3a', w: 64 });
check('binSvg: uses the bin colour, the 74 × 96 box and hides from screen readers', g.includes('#3f7a3a') && g.includes('viewBox="0 0 74 96"') && g.includes('aria-hidden="true"'), g.slice(0, 120));
check('binSvg: width as asked', /width="64"/.test(g));
check('binSvg: no colour → grey from the theme ink', binSvg({ colour: '', w: 64 }).includes('--oriel-ink'));
check('binSvg: dark adds a light outline; light does not', /stroke="rgba\(255,255,255/.test(binSvg({ colour: '#2b2724', w: 64, dark: true })) && !/stroke="rgba\(255,255,255/.test(binSvg({ colour: '#2b2724', w: 64 })));
check('binSvg: nothing active inside', !/<script|\son[a-z]+=/i.test(binSvg({ colour: '"><script>', w: 64 })));
check('binSvg: a colour that is not a hex or a known name is not used', !binSvg({ colour: 'red;}', w: 64 }).includes('red;}'));

let failed = 0;
for (const [s, n, x] of results) { if (s === 'FAIL') failed++; console.log(s, n, s === 'FAIL' ? x : ''); }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
