/* The Vacuum page's drawing, drawn in code as an isometric picture: the base station (tower with tinted tank windows,
   dust-bag hatch and a ramp) and the robot on the ramp. Tanks are tinted only: the robot reports a tank as installed
   or not, never how full it is. Live parts have ids the page uses: vaRobot (the robot), vaRamp, vaSteam (three .stm
   paths over the mop). Labels are not drawn here: anchors say where each part's label line starts. */
import { VAC_ART as A } from '../theme/fixed.js';

const W = 580, H = 600, OX = 300, OY = 410;
const P = (x, y, z) => [OX + (x - y) * 0.866, OY + (x + y) * 0.5 - z];
const pts = (a) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const R = (p) => [Math.round(p[0]), Math.round(p[1])];
function box(x0, y0, x1, y1, z0, z1, top, l, r, extra = '') {
  const a = P(x0, y0, z1), b = P(x1, y0, z1), c = P(x1, y1, z1), d = P(x0, y1, z1), c0 = P(x1, y1, z0), b0 = P(x1, y0, z0), d0 = P(x0, y1, z0);
  return `<polygon points="${pts([b, c, c0, b0])}" fill="${r}" ${extra}/><polygon points="${pts([d, c, c0, d0])}" fill="${l}" ${extra}/>`
    + `<polygon points="${pts([a, b, c, d])}" fill="${top}" ${extra}/>`;
}

/* the robot seen from above at centre (cx, cy), radii rx, ry */
function robot(cx, cy, rx, ry) {
  const k = rx / 118;
  return `<g id="vaRobot"><ellipse cx="${cx}" cy="${cy + 14 * k}" rx="${rx}" ry="${ry}" fill="${A.robotFoot}"/>`
    + `<path d="M${cx - rx} ${cy} v${12 * k} a${rx} ${ry} 0 0 0 ${2 * rx} 0 v${-12 * k}" fill="${A.robotSide}"/>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${A.robotTop}" stroke="${A.robotEdge}" stroke-width="1.5"/>`
    + `<path d="M${cx - 20 * k} ${cy - 14 * k} v${-12 * k} a${30 * k} ${15 * k} 0 0 0 ${60 * k} 0 v${12 * k}" fill="${A.lidarSide}"/>`
    + `<ellipse cx="${cx + 10 * k}" cy="${cy - 26 * k}" rx="${30 * k}" ry="${15 * k}" fill="${A.lidarTop}" stroke="${A.robotEdge}"/>`
    + `<circle cx="${cx - 62 * k}" cy="${cy + 8 * k}" r="${4 * k}" fill="${A.led}"/></g>`;
}

/** parts: station parts that are configured; robot: 'dock' | 'away' | 'none'; tower: draw the tower (else a low dock). */
export function stationArt({ parts = [], robot: where = 'dock', tower = true } = {}) {
  let s = '';
  const sh = P(0, 40, 0);
  s += `<ellipse cx="${sh[0].toFixed(1)}" cy="${(sh[1] + 10).toFixed(1)}" rx="${tower ? 240 : 200}" ry="${tower ? 88 : 72}" fill="${A.shadow}"/>`;
  s += `<g id="vaRamp">` + box(-120, tower ? -60 : -20, 120, 190, 0, 16, A.rampTop, A.rampL, A.rampR)
    + `<polygon points="${pts([P(-80, 0, 16), P(80, 0, 16), P(80, 150, 16), P(-80, 150, 16)])}" fill="${A.tray}" stroke="${A.edge}"/></g>`;
  const anchors = {};
  if (tower) {
    s += box(-120, -160, 120, -20, 0, 260, A.towerTop, A.towerL, A.towerR, `stroke="${A.edge}"`);
    const win = (x0, x1, z0, z1, fill) => `<polygon class="vaTank" points="${pts([P(x0, -20, z1), P(x1, -20, z1), P(x1, -20, z0), P(x0, -20, z0)])}" fill="${fill}" opacity=".5" stroke="${A.glass}"/>`;
    s += win(-100, -10, 60, 200, A.clean) + win(10, 100, 60, 200, A.dirty);
    s += `<polygon points="${pts([P(120, -140, 210), P(120, -60, 210), P(120, -60, 140), P(120, -140, 140)])}" fill="${A.hatch}" stroke="${A.hatchEdge}"/>`;
    const at = { clean_water: P(-55, -20, 170), dirty_water: P(55, -20, 120), dust_bag: P(120, -100, 175), detergent: P(0, -90, 260) };
    parts.forEach((p) => { if (at[p]) anchors[p] = R(at[p]); });
  }
  const rc = R(P(0, 85, 16));
  if (where === 'dock') {
    s += robot(rc[0], rc[1], 118, 59);
    s += `<g id="vaSteam">` + [0, 1, 2].map((i) => `<path class="stm" style="animation-delay:${i * 0.6}s" d="M${rc[0] + 40 + i * 26} ${rc[1] + 40} q-7 -12 0 -24 q7 -12 0 -24" fill="none" stroke="${A.steam}" stroke-width="2.4" stroke-linecap="round"/>`).join('') + `</g>`;
  } else if (where === 'away') {
    s += `<ellipse cx="${rc[0]}" cy="${rc[1]}" rx="118" ry="59" fill="none" stroke="${A.outline}" stroke-width="1.5" stroke-dasharray="6 6"/>`;
  }
  anchors.mop = [rc[0] + 70, rc[1] + 30];
  if (parts.includes('mop_pad')) anchors.mop_pad = anchors.mop;
  return { svg: `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${s}</svg>`, anchors, robotAt: rc, box: { w: W, h: H } };
}

/** The small robot for the other vacuums' cards. */
export function robotArt(size) {
  return `<svg viewBox="0 0 120 70" width="${size}" height="${Math.round(size * 70 / 120)}" aria-hidden="true">${robot(60, 32, 54, 27).replace('id="vaRobot"', '')}</svg>`;
}
