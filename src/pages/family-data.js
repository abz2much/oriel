/* Household page: pure logic, no DOM. Calendar events (parsed from HA's calendar API), finished events, today's timeline
   and where the "now" line goes, the countdown, the next days, which bins are due, bin sizes and failed calendars.
   Events are parseEvent results plus ci (the calendar's index) and cal (its name). */
import { S, t } from '../strings.js';

const DAY = 86400000;
export const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const dayIdx = (d, base) => Math.round((day0(d) - base) / DAY);
const localDate = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s); };

/* a calendar API event -> { allDay, start, end (exclusive for all-day), title } */
export function parseEvent(ev) {
  const raw = (v) => (v && typeof v === 'object' ? v.dateTime || v.date : v);
  const a = raw(ev.start), b = raw(ev.end); if (!a) return null;
  const allDay = (ev.start && typeof ev.start === 'object' && !!ev.start.date && !ev.start.dateTime) || (typeof a === 'string' && a.length === 10);
  const start = allDay ? localDate(a) : new Date(a), end = b ? (allDay ? localDate(b) : new Date(b)) : start;
  if (isNaN(start)) return null;
  return { allDay, start, end: isNaN(end) ? start : end, title: String(ev.summary || '') };
}
/* day indexes (0 = today) an event covers; all-day ends are exclusive */
export function spanOf(e, base) {
  const s = dayIdx(e.start, base); let en = e.allDay ? dayIdx(e.end, base) - 1 : dayIdx(new Date(e.end - (e.end > e.start ? 1 : 0)), base);
  if (en < s) en = s; return [s, en];
}

/* a timed event is over once it has ended (or, with no end, once it has started); all-day events never are on their day */
export function isFinished(e, now) {
  if (e.allDay) return false;
  return e.end > e.start ? e.end <= now : e.start < now;
}
const byStart = (x, y) => (y.allDay - x.allDay) || (x.allDay ? 0 : x.start - y.start) || x.title.localeCompare(y.title);

/* today's events, all-day first then by start; the now line goes after every event that has started */
export function todayTimeline(events, now) {
  const base = day0(now);
  const list = events.filter((e) => { const [s, en] = spanOf(e, base); return s <= 0 && en >= 0; }).sort(byStart);
  const items = list.map((e) => ({ e, past: isFinished(e, now) }));
  let nowAt = 0; items.forEach((x, i) => { if (x.e.allDay || x.e.start <= now) nowAt = i + 1; });
  return { items, nowAt };
}

/* the next timed event today that has not started, with whole minutes to go (rounded up) */
export function countdown(events, now) {
  const base = day0(now);
  const next = events.filter((e) => !e.allDay && e.start > now && dayIdx(e.start, base) === 0).sort(byStart)[0];
  return next ? { title: next.title, mins: Math.ceil((next.start - now) / 60000) } : null;
}
export function inWords(mins) {
  const h = Math.floor(mins / 60), m = mins % 60;
  return h === 0 ? t('fm_in_m', { m }) : m === 0 ? t('fm_in_h', { h }) : t('fm_in_hm', { h, m });
}

/* days 1..days after today that have events; an event shows once, on its first day in that range */
export function comingDays(events, now, days = 7) {
  const base = day0(now), map = new Map();
  events.forEach((e) => {
    const [s, en] = spanOf(e, base); if (en < 1 || s > days) return;
    const d = Math.max(s, 1); if (!map.has(d)) map.set(d, []); map.get(d).push({ e });
  });
  return [...map.keys()].sort((a, b) => a - b).map((d) => ({ d, date: new Date(base.getFullYear(), base.getMonth(), base.getDate() + d), ev: map.get(d).sort((x, y) => byStart(x.e, y.e)) }));
}

/* next: per bin, days until its next collection (null unknown, -1 none) */
export function binDue(next) {
  const today = [], tomorrow = [];
  next.forEach((d, i) => { if (d === 0) today.push(i); else if (d === 1) tomorrow.push(i); });
  return { today, tomorrow };
}
const joinNames = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' ' + S.and_word + ' ' + names[names.length - 1]);
/* the banner: bins going out tonight (collection tomorrow) win over today's */
export function binPill(due, labels) {
  if (due.tomorrow.length) return t('fm_bin_tonight', { b: joinNames(due.tomorrow.map((i) => labels[i])) });
  if (due.today.length) return t('fm_bin_today', { b: joinNames(due.today.map((i) => labels[i])) });
  return '';
}
export function binSize(n) {
  return n <= 3 ? { size: 'l', drawn: n } : n <= 6 ? { size: 'm', drawn: n } : { size: 's', drawn: 6 };
}

/* res: per calendar, its events or null when the fetch failed */
export function failedCalendars(res, names) {
  const bad = res.map((r, i) => (r === null ? names[i] : null)).filter((n) => n !== null);
  return { all: res.length > 0 && bad.length === res.length, names: bad };
}
