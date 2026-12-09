/* Climate page drawings, as SVG strings: the thermostat dial, the weather icons and the small chart under each dial.
   Colours come in a palette (CLIMATE in src/theme/fixed.js), so this file holds none of its own. */
import { valueToAngle } from './climate-data.js';

const C = 150, R = 118, f1 = (n) => Math.round(n * 10) / 10;
const pt = (deg, r = R) => { const a = (deg * Math.PI) / 180; return [f1(C + r * Math.cos(a)), f1(C + r * Math.sin(a))]; };
const arc = (a1, a2, r = R) => { const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r); return `M${x1} ${y1}A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2} ${y2}`; };

/* the dial: track, progress to the current temperature, the gap to the target while heating, ticks, end labels,
   the now-dot and the knob. key: heating | idle | off | other | unavailable. id keeps gradient ids unique. */
export function dialSvg({ min, max, now, target, key, id, pal, fs = 12 }) { /* fs: end label size in drawing units (the page passes what shows as 12 px) */
  const p = pal, col = key === 'heating' ? p.heat : key === 'idle' ? p.idle : p.off; /* no hvac_action ('other'): neutral, as the spec says */
  const A = (v) => valueToAngle(v, min, max), out = [];
  out.push(`<svg viewBox="0 0 300 300" class="dsv" aria-hidden="true"><defs><linearGradient id="clg-${id}" x1="0" x2="1"><stop offset="0" stop-color="${p.cold}"/><stop offset="1" stop-color="${col}"/></linearGradient></defs>`);
  out.push(`<circle cx="${C}" cy="${C}" r="98" fill="${p.face}"/>`);
  for (let v = Math.ceil(min); v <= Math.floor(max); v++) {
    const even = v % 2 === 0, [x1, y1] = pt(A(v), R + 16), [x2, y2] = pt(A(v), R + (even ? 24 : 20));
    out.push(`<line class="tk" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${even ? p.tick : p.tickSoft}" stroke-width="1.5"/>`);
  }
  out.push(`<path class="trk" d="${arc(135, 405)}" fill="none" stroke="${p.track}" stroke-width="16" stroke-linecap="round"/>`);
  if (now != null && A(now) > 135.5) out.push(`<path class="prog" d="${arc(135, A(now))}" fill="none" stroke="url(#clg-${id})" stroke-width="16" stroke-linecap="round"/>`);
  if (key === 'heating' && now != null && target != null && Math.abs(A(target) - A(now)) > 1) {
    const lo = Math.min(A(now), A(target)), hi = Math.max(A(now), A(target));
    out.push(`<path class="gap" d="${arc(lo, hi)}" fill="none" stroke="${p.heat}" stroke-width="16" stroke-dasharray="2 5"/>`);
  }
  const [lx, ly] = pt(135, R + 22 + fs), [rx, ry] = pt(405, R + 22 + fs);
  out.push(`<text x="${lx}" y="${ly}" font-size="${f1(fs)}" text-anchor="middle" fill="${p.ink}">${f1(min)}°</text><text x="${rx}" y="${ry}" font-size="${f1(fs)}" text-anchor="middle" fill="${p.ink}">${f1(max)}°</text>`);
  if (now != null) { const [x, y] = pt(A(now)); out.push(`<circle class="now" cx="${x}" cy="${y}" r="5" fill="${p.dot}" stroke="${p.knob}" stroke-width="2"/>`); }
  if (target != null) { const [x, y] = pt(A(target)); const ring = key === 'heating' ? p.ringHeat : key === 'idle' ? p.ringIdle : p.ringOff;
    out.push(`<circle class="knob" cx="${x}" cy="${y}" r="17" fill="${p.knob}" stroke="${ring || col}" stroke-width="4"/>`); }
  out.push('</svg>');
  return out.join('');
}

/* weather icons, 48 × 48, one per Home Assistant condition */
const cloud = (c, dy = 0) => `<path d="M14 ${36 + dy}h22a8 8 0 000-16 11 11 0 00-21 3 6.5 6.5 0 00-1 13z" fill="${c}"/>`;
const drops = (c, n) => `<path d="${[17, 25, 33].slice(0, n).map((x) => `M${x} 36l-2 6`).join('')}" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`;
const ICONS = {
  sunny: (w) => `<circle cx="24" cy="24" r="9" fill="${w.sun}"/><path d="M24 7v4M24 37v4M7 24h4M37 24h4M12 12l3 3M33 33l3 3M36 12l-3 3M15 33l-3 3" stroke="${w.sun}" stroke-width="2.5" stroke-linecap="round"/>`,
  'clear-night': (w) => `<path d="M30 9a15 15 0 1 0 9 26A12 12 0 0 1 30 9z" fill="${w.moon}"/>`,
  partlycloudy: (w) => `<circle cx="19" cy="18" r="8" fill="${w.sun}"/><path d="M18 38h18a7 7 0 000-14 9 9 0 00-17 2 6 6 0 00-1 12z" fill="${w.cloud}"/>`,
  cloudy: (w) => cloud(w.cloud),
  fog: (w) => `${cloud(w.cloud, -6)}<path d="M10 36h28M14 41h22" stroke="${w.fog}" stroke-width="2.5" stroke-linecap="round"/>`,
  rainy: (w) => cloud(w.cloud, -6) + drops(w.rain, 2),
  pouring: (w) => cloud(w.cloudDark, -6) + drops(w.rain, 3),
  lightning: (w) => `${cloud(w.cloudDark, -6)}<path d="M25 30l-5 8h6l-3 7" stroke="${w.bolt}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`,
  'lightning-rainy': (w) => `${cloud(w.cloudDark, -6)}<path d="M27 30l-5 8h6l-3 7" stroke="${w.bolt}" stroke-width="2.5" fill="none"/>${drops(w.rain, 1)}`,
  snowy: (w) => `${cloud(w.cloud, -6)}<g fill="${w.snow}"><circle cx="17" cy="39" r="2.2"/><circle cx="25" cy="42" r="2.2"/><circle cx="33" cy="39" r="2.2"/></g>`,
  'snowy-rainy': (w) => `${cloud(w.cloud, -6)}<circle cx="18" cy="40" r="2.2" fill="${w.snow}"/>${drops(w.rain, 3).replace('M17 36l-2 6', '')}`,
  hail: (w) => `${cloud(w.cloudDark, -6)}<g fill="${w.snow}"><rect x="15" y="37" width="4" height="4" rx="1"/><rect x="23" y="40" width="4" height="4" rx="1"/><rect x="31" y="37" width="4" height="4" rx="1"/></g>`,
  windy: (w) => `<path d="M8 18h22a5 5 0 1 0-5-5M8 26h30a5 5 0 1 1-5 5M8 34h16" stroke="${w.cloud}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  'windy-variant': (w) => `${cloud(w.cloud, -8)}<path d="M8 38h24a4 4 0 1 1-4 4" stroke="${w.fog}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  exceptional: (w) => `<circle cx="24" cy="24" r="15" fill="none" stroke="${w.sun}" stroke-width="2.6"/><path d="M24 15v11" stroke="${w.sun}" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="32" r="2" fill="${w.sun}"/>`,
};
export const WX_CONDITIONS = Object.keys(ICONS);
export function wxIcon(condition, w) {
  const f = ICONS[condition] || ICONS.cloudy;
  return `<svg viewBox="0 0 48 48" class="wx" aria-hidden="true">${f(w)}</svg>`;
}

/* the small chart under a dial: heating bands, the outside temperature (if any) and the thermostat's own line, gaps where values are null */
export function sparkSvg({ vals, outside, heat, lo, hi, w, h, pal }) {
  const n = Math.max((vals || []).length, (outside || []).length, (heat || []).length, 2), X = (i) => f1((i * w) / (n - 1));
  /* each line on its own scale (at least 3° tall), so a cold outside does not flatten the room's line; the chart has no axis */
  const scale = (arr) => { const v = (arr || []).filter((x) => x != null); if (!v.length) return [lo, hi]; let a = Math.min(...v), b = Math.max(...v); if (b - a < 3) { const m = (a + b) / 2; a = m - 1.5; b = m + 1.5; } return [a, b]; };
  let sc = scale(vals); const Y = (v) => f1(h - 4 - ((v - sc[0]) / Math.max(0.1, sc[1] - sc[0])) * (h - 8)), bw = w / (n - 1), out = [];
  out.push(`<svg viewBox="0 0 ${w} ${h}" class="spk" preserveAspectRatio="none" aria-hidden="true">`);
  (heat || []).forEach((on, i) => { if (on) out.push(`<rect class="hb" x="${f1(Math.max(0, X(i) - bw / 2))}" y="0" width="${f1(bw)}" height="${h}" fill="${pal.band}"/>`); });
  const line = (arr, cls, col, sw) => {
    let seg = [];
    const flush = () => { if (seg.length > 1) out.push(`<path class="${cls}" d="M${seg.join('L')}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`); seg = []; };
    (arr || []).forEach((v, i) => { if (v == null) flush(); else seg.push(`${X(i)} ${Y(v)}`); }); flush();
  };
  if (outside && outside.some((v) => v != null)) {
    const own = sc; sc = scale(outside);
    const before = out.length; line(outside, 'out', pal.outside, 1.6);
    if (out.length > before + 1) { /* several outside segments: keep one class="out" group */ const segs = out.splice(before); out.push(`<g class="out">${segs.join('').replace(/class="out"/g, 'class="os"')}</g>`); }
    sc = own;
  }
  line(vals, 'ln', (heat || []).some(Boolean) && heat[heat.length - 1] ? pal.heat : pal.idle, 2.4);
  out.push('</svg>');
  return out.join('');
}
