/* The System page's drawing, as SVG strings in the viewBox 0 0 570 600: a tall tower (glass side with two lit fans, a
   light strip down the front, vents on top) on a status ring, and the watched things round it, each on a line into
   the tower. Things are drawn at 0,0 (the point their base stands on); the page moves them into their places and adds
   the names and pills. Status colours are the CSS variables --sy-ok and --sy-warn, set from the theme in ART_CSS. */
import { SYS_LIGHT, SYS_DARK } from '../theme/fixed.js';
import { THEMES, DEFAULT_THEME } from '../theme/themes.js';

const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
/** The drawing's colours for a theme: a warm white tower on light themes, a graphite one tinted by the theme on dark ones. */
export function sysPalette(themeId) {
  const th = THEMES[themeId] || THEMES[DEFAULT_THEME];
  if (th.style !== 'dark' || !th.base) return Object.assign({}, SYS_LIGHT, { dark: false });
  const g = mix(SYS_DARK.grey, th.base, SYS_DARK.toBase), out = Object.assign({}, SYS_LIGHT, SYS_DARK.fixed, { dark: true });
  Object.entries(SYS_DARK.tint).forEach(([k, v]) => { out[k] = v >= 0 ? mix(g, '#ffffff', v) : mix(g, '#000000', -v); });
  return out;
}

export const CX = 285, CY = 330; /* the tower's centre on the ring */
const OK = 'var(--sy-ok)', WARN = 'var(--sy-warn)';
const f1 = (v) => (Math.round(v * 10) / 10).toString();

/* an isometric box from its back corner x,y: footprint w × d, height h */
function iso(x, y, w, d, h, top, left, right) {
  const X = (u, v) => x + (u - v) * 0.866, Y = (u, v, z) => y + (u + v) * 0.5 - z;
  const pts = (a) => a.map(([u, v, z]) => f1(X(u, v)) + ',' + f1(Y(u, v, z))).join(' ');
  const face = (pp, c) => `<polygon points="${pts(pp)}" fill="${c}" stroke="${c}" stroke-width="1.5" stroke-linejoin="round"/>`;
  return face([[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]], left) + face([[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]], right) + face([[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]], top);
}
/* an upright cylinder standing on x,y */
const cyl = (x, y, r, h, side, top) => `<path d="M${f1(x - r)} ${f1(y - h)}v${f1(h)}a${f1(r)} ${f1(r / 2)} 0 0 0 ${f1(2 * r)} 0v${f1(-h)}z" fill="${side}"/><ellipse cx="${f1(x)}" cy="${f1(y - h)}" rx="${f1(r)}" ry="${f1(r / 2)}" fill="${top}"/>`;
const shadow = (x, y, rx) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx * 0.32)}" fill="url(#syShadow)"/>`;

/** Gradients the other parts use. One per page: the page puts it first in its SVG. */
export function defsSvg(p) {
  return `<defs><linearGradient id="syGSide" x1="0" x2="1"><stop offset="0" stop-color="${p.side0}"/><stop offset=".45" stop-color="${p.side1}"/><stop offset="1" stop-color="${p.side2}"/></linearGradient>`
    + `<linearGradient id="syGBase" x1="0" x2="1"><stop offset="0" stop-color="${p.base0}"/><stop offset=".5" stop-color="${p.base1}"/><stop offset="1" stop-color="${p.base2}"/></linearGradient>`
    + `<linearGradient id="syGL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.left0}"/><stop offset="1" stop-color="${p.left1}"/></linearGradient>`
    + `<linearGradient id="syGR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.right0}"/><stop offset="1" stop-color="${p.right1}"/></linearGradient>`
    + `<linearGradient id="syGT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.top0}"/><stop offset="1" stop-color="${p.top1}"/></linearGradient>`
    + `<radialGradient id="syGNova" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${p.orb0}"/><stop offset=".6" stop-color="${p.orb1}"/><stop offset="1" stop-color="${p.orb2}"/></radialGradient>`
    + `<radialGradient id="syGCloud" cx=".4" cy=".2" r=".9"><stop offset="0" stop-color="${p.cloud0}"/><stop offset="1" stop-color="${p.cloud1}"/></radialGradient>`
    + `<radialGradient id="syShadow"><stop offset="0" stop-color="${p.shadow}"/><stop offset="1" stop-color="${p.shadow}" stop-opacity="0"/></radialGradient>`
    + `<filter id="sySoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
}

/** The status ring under the tower. */
export function ringSvg(bad) {
  const c = bad ? WARN : OK, e = `cx="${CX}" cy="${CY + 14}" rx="176" ry="80"`;
  return `<g class="syRing"><ellipse ${e} fill="${c}" opacity=".10"/><ellipse ${e} fill="none" stroke="${c}" stroke-opacity=".25" stroke-width="18"/><ellipse ${e} fill="none" stroke="${c}" stroke-width="5"/></g>`;
}

/** The tower: glass side with two lit fans, a light strip and power light on the front, vents on top. */
export function towerSvg(bad, p) {
  const tw = 96, td = 56, th = 178, tx = CX - 17, ty = CY - 22, glow = bad ? WARN : OK;
  const gx = tx - td * 0.866, gy = ty + td * 0.5, fx = tx + tw * 0.866, fy = ty + tw * 0.5;
  const fan = (s, t, r) => `<g transform="translate(${s} ${t})"><circle r="${r + 3}" fill="none" stroke="${glow}" stroke-width="2.4" opacity=".9"/><circle r="${r}" fill="${p.fan}"/>`
    + `<g class="spin">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M0 0C${f1(r * 0.15)} ${f1(-r * 0.5)} ${f1(r * 0.55)} ${f1(-r * 0.75)} ${f1(r * 0.85)} ${f1(-r * 0.45)}C${f1(r * 0.5)} ${f1(-r * 0.3)} ${f1(r * 0.25)} ${f1(-r * 0.1)} 0 0z" fill="${p.blade}" transform="rotate(${f1(i * 51.4)})"/>`).join('')}</g>`
    + `<circle r="${f1(r * 0.28)}" fill="${p.orb1}" stroke="${glow}" stroke-width="1.2"/></g>`;
  const vents = [0, 1, 2, 3, 4, 5].map((i) => { const u = 12 + i * 13; return `<line x1="${f1(tx + (u - 10) * 0.866)}" y1="${f1(ty + (u + 10) * 0.5 - th)}" x2="${f1(tx + (u - td + 10) * 0.866)}" y2="${f1(ty + (u + td - 10) * 0.5 - th)}" stroke="${p.vent}" stroke-width="2" stroke-linecap="round"/>`; }).join('');
  return `<g class="syTower">${shadow(CX + 4, CY + 30, 110)}<ellipse cx="${CX}" cy="${CY + 14}" rx="70" ry="30" fill="${glow}" opacity=".35" filter="url(#sySoft)" class="glow"/>`
    + iso(tx, ty, tw, td, th, 'url(#syGT)', p.glassEdge, 'url(#syGR)')
    + `<g transform="matrix(0.866 0.5 0 -1 ${f1(gx)} ${f1(gy)})"><rect x="6" y="8" width="${tw - 12}" height="${th - 16}" rx="5" fill="${p.glass}"/><rect x="6" y="8" width="${tw - 12}" height="${th - 16}" rx="5" fill="${glow}" opacity=".1"/>`
    + `<g transform="scale(1 -1)">${fan(tw / 2, -(th - 46), 24)}${fan(tw / 2, -(th - 104), 24)}</g>`
    + `<rect x="14" y="14" width="${tw - 28}" height="16" rx="3" fill="${p.strip}"/><rect x="18" y="18" width="${tw - 36}" height="3" rx="1.5" fill="${glow}" class="glow"/>`
    + `<path d="M10 ${th - 14}L${f1(tw * 0.55)} ${th - 14}L10 ${th * 0.5}z" fill="#fff" opacity=".06"/></g>`
    + `<g transform="matrix(-0.866 0.5 0 -1 ${f1(fx)} ${f1(fy)})"><rect x="${td / 2 - 2.5}" y="16" width="5" height="${th - 46}" rx="2.5" fill="${glow}"/>`
    + `<rect x="${td / 2 - 7}" y="12" width="14" height="${th - 38}" rx="7" fill="${glow}" opacity=".3" filter="url(#sySoft)" class="glow"/>`
    + `<circle cx="${td / 2}" cy="${th - 16}" r="5" fill="${p.button}" stroke="${p.buttonEdge}"/><circle cx="${td / 2}" cy="${th - 16}" r="2" fill="${glow}"${bad ? ' class="blink"' : ''}/></g>`
    + vents + '</g>';
}

/* an antenna on a base, with a light on its tip */
function antenna(tall, bad, p) {
  const h = tall ? 92 : 64, r = 9, c = bad ? WARN : OK, cls = bad ? 'blink' : 'glow';
  return shadow(0, 4, 34) + cyl(0, 0, 24, 12, 'url(#syGBase)', p.baseTop) + cyl(0, -12, r, h, 'url(#syGSide)', p.cap)
    + `<ellipse cx="0" cy="${-12 - h}" rx="${r}" ry="${r / 2}" fill="${c}" class="${cls}"/>`
    + `<ellipse cx="0" cy="${-14 - h}" rx="${r + 8}" ry="${(r + 8) / 2}" fill="${c}" opacity=".3" filter="url(#sySoft)" class="${cls}"/>`;
}
/* a small light on a thing that is not an antenna: glows when OK, blinks amber when not */
const lamp = (x, y, bad) => `<circle cx="${x}" cy="${y}" r="3" fill="${bad ? WARN : OK}" class="${bad ? 'blink' : 'glow'}"/>`;

/** One watched thing, drawn standing on 0,0. Kinds: zigbee, zwave, remote, other, backups, nova. */
export function thingSvg(kind, bad, p) {
  if (kind === 'zigbee') return antenna(false, bad, p);
  if (kind === 'zwave') return antenna(true, bad, p);
  if (kind === 'remote') return shadow(0, 4, 40) + `<path d="M-30 -6a17 17 0 010-34 24 24 0 0146-6 18 18 0 0116 40z" fill="url(#syGCloud)" stroke="${p.cloudEdge}" stroke-width="1.2"/>`
    + `<rect x="-9" y="-26" width="18" height="14" rx="3" fill="${bad ? WARN : OK}" class="${bad ? 'blink' : 'glow'}"/><path d="M-5 -26v-4a5 5 0 0110 0v4" fill="none" stroke="${bad ? WARN : OK}" stroke-width="2.4"/>`;
  if (kind === 'nova') return shadow(0, 4, 30) + `<circle cx="0" cy="-30" r="34" fill="${bad ? WARN : '#c9b8ff'}" opacity=".35" filter="url(#sySoft)" class="${bad ? 'blink' : 'glow'}"/><circle cx="0" cy="-30" r="27" fill="url(#syGNova)"/>`
    + `<path d="M0 -46c2 10 6 14 16 16-10 2-14 6-16 16-2-10-6-14-16-16 10-2 14-6 16-16z" fill="${p.star}"/>`;
  if (kind === 'backups') return shadow(0, 2, 46) + iso(0, -46, 50, 34, 14, 'url(#syGT)', 'url(#syGL)', 'url(#syGR)') + iso(0, -60, 50, 34, 14, 'url(#syGT)', 'url(#syGL)', 'url(#syGR)')
    + lamp(-20.8, -31, bad) + lamp(-20.8, -45, bad);
  return shadow(0, 4, 36) + iso(0, -30, 44, 44, 18, 'url(#syGT)', 'url(#syGL)', 'url(#syGR)') + lamp(-28, -14, bad);
}

/** The line from a thing into the tower. OK: dots flow along it. Not OK: it breaks in the middle, with a cross. */
export function lineSvg(from, to, bad) {
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
  if (bad) {
    const a = { x: mx - (mx - from.x) * 0.18, y: my - (my - from.y) * 0.18 }, b = { x: mx + (to.x - mx) * 0.18, y: my + (to.y - my) * 0.18 };
    return `<g class="syLine bad"><path d="M${f1(from.x)} ${f1(from.y)}L${f1(a.x)} ${f1(a.y)}" stroke="${WARN}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 9" fill="none"/>`
      + `<path d="M${f1(b.x)} ${f1(b.y)}L${f1(to.x)} ${f1(to.y)}" stroke="${WARN}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 9" opacity=".45" fill="none"/>`
      + `<g class="sy-x"><circle cx="${f1(mx)}" cy="${f1(my)}" r="12" fill="${WARN}"/><path d="M${f1(mx - 4.5)} ${f1(my - 4.5)}l9 9M${f1(mx + 4.5)} ${f1(my - 4.5)}l-9 9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g></g>`;
  }
  const d = `M${f1(from.x)} ${f1(from.y)}L${f1(to.x)} ${f1(to.y)}`;
  return `<g class="syLine"><path d="${d}" stroke="${OK}" stroke-opacity=".22" stroke-width="5" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${OK}" stroke-width="3.2" stroke-linecap="round" fill="none" class="flow"/></g>`;
}

/** Motion and the status colours. All motion stops when the device asks for reduced motion. */
export const ART_CSS = `
#pgSystem{--sy-ok:rgb(var(--oriel-good-bar));--sy-warn:rgb(var(--oriel-warn-mark))}
#syArt .flow{stroke-dasharray:2 11;animation:syFlow 1.6s linear infinite}
@keyframes syFlow{to{stroke-dashoffset:-26}}
#syArt .glow{animation:syGlow 3.2s ease-in-out infinite}
@keyframes syGlow{50%{opacity:.35}}
#syArt .blink{animation:syBlink 1.2s ease-in-out infinite}
@keyframes syBlink{50%{opacity:.25}}
#syArt .spin{transform-box:fill-box;transform-origin:center;animation:sySpin 2.4s linear infinite}
@keyframes sySpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){#syArt .flow,#syArt .glow,#syArt .blink,#syArt .spin{animation:none}}
`;
