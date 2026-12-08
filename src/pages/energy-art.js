/* The Energy page's drawings, drawn in code as isometric pictures: the house on its disc (with the ring that shows
   where its power comes from), a ground-mounted solar array, the grid meter cabinet and the home battery.
   Like the Living room drawing they keep their own palette in every theme. Live parts have ids the page updates:
   enRgS / enRgB / enRgG (ring arcs), enSun and enArrPv (dimmed with no sun), enBLv (battery level). */
import { ENERGY_ART as A } from '../theme/fixed.js';

/* the drawings name their colours @key; paint() fills them in from ENERGY_ART */
const paint = (svg) => svg.replace(/@([a-z]+\d+)/g, (m, k) => A[k] || m);
const RING = [A.shared1, A.shared2, A.shared3]; /* solar, battery, grid */
const iso = (ox, oy, s) => (x, y, z) => [ox + (x - y) * 0.866 * s, oy + (x + y) * 0.5 * s - z * s];
const P = (pts) => pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const poly = (q, pts, a) => `<polygon points="${P(pts.map((p) => q(...p)))}" ${a}/>`;
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/* a quad on a plane given its four corners (world), split into a cols x rows grid of cells */
function cells(q, A, B, C, D, cols, rows, gap, a) {
  let s = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u0 = c / cols + gap, u1 = (c + 1) / cols - gap, v0 = r / rows + gap, v1 = (r + 1) / rows - gap;
    const at = (u, v) => lerp(lerp(A, B, u), lerp(D, C, u), v);
    s += poly(q, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], a);
  }
  return s;
}
/* a box: the two faces the viewer sees (y = y1 and x = x1) and the top */
function box(q, x0, y0, x1, y1, z0, z1, top, left, right, extra = '') {
  return poly(q, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], `fill="${left}" ${extra}`)
    + poly(q, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], `fill="${right}" ${extra}`)
    + poly(q, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], `fill="${top}" ${extra}`);
}
function tree(q, x, y, h, k) {
  const b = q(x, y, 0), t = q(x, y, h * 0.45);
  return `<ellipse cx="${b[0]}" cy="${b[1]}" rx="${9 * k}" ry="${4.5 * k}" fill="@shared4"/>`
    + `<line x1="${b[0]}" y1="${b[1]}" x2="${t[0]}" y2="${t[1]}" stroke="@shared5" stroke-width="${2.4 * k}" stroke-linecap="round"/>`
    + `<circle cx="${t[0] - 3 * k}" cy="${t[1] - 6 * k}" r="${8 * k}" fill="@shared6"/>`
    + `<circle cx="${t[0] + 4 * k}" cy="${t[1] - 9 * k}" r="${7 * k}" fill="@shared7"/>`
    + `<circle cx="${t[0]}" cy="${t[1] - 15 * k}" r="${6.5 * k}" fill="@shared8"/>`
    + `<circle cx="${t[0] - 2 * k}" cy="${t[1] - 16 * k}" r="${2.5 * k}" fill="@shared9"/>`;
}

/* the house on its disc, with the ring of where its power comes from (shares: [[colour, fraction]]) */
export function houseArt() {
  const s = 2.15, ox = 240, oy = 112, q = iso(ox, oy, s);
  const c = q(32, 20, 0), rx = 52 * s * 1.2247, ry = 52 * s * 0.7071;
  let g = `<defs>
    <radialGradient id="en_hDisc" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="@house1" stop-opacity=".75"/><stop offset="1" stop-color="@house2" stop-opacity=".35"/></radialGradient>
    <linearGradient id="en_hRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="@house3"/><stop offset="1" stop-color="@house4"/></linearGradient>
    <linearGradient id="en_hPv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="@house5"/><stop offset="1" stop-color="@house6"/></linearGradient>
    <radialGradient id="en_hWin" cx="50%" cy="60%" r="70%"><stop offset="0" stop-color="@house7"/><stop offset="1" stop-color="@house8"/></radialGradient>
    <radialGradient id="en_hGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="@house9" stop-opacity=".55"/><stop offset="1" stop-color="@house9" stop-opacity="0"/></radialGradient>
  </defs>`;
  g += `<ellipse cx="${c[0]}" cy="${c[1] + 10}" rx="${rx + 8}" ry="${ry + 8}" fill="@house10"/>`;
  g += `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="url(#en_hDisc)" stroke="@house11" stroke-width="1.5"/>`;
  // the ring, each source an arc by its share
  g += `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="none" stroke="@house12" stroke-width="11"/>`;
  ['enRgS', 'enRgB', 'enRgG'].forEach((id, i) => { g += `<ellipse id="${id}" cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="none" stroke="${RING[i]}" stroke-width="11" pathLength="100" stroke-dasharray="0 100"/>`; });
  // garden path and a glow at the door
  g += poly(q, [[27, 40, 0], [34, 40, 0], [37, 70, 0], [25, 70, 0]], 'fill="@house13"');
  for (let i = 0; i < 5; i++) g += poly(q, [[27 + i * 0.4, 44 + i * 5.4, 0.05], [34 + i * 0.6, 44 + i * 5.4, 0.05], [34.3 + i * 0.6, 47.6 + i * 5.4, 0.05], [26.6 + i * 0.4, 47.6 + i * 5.4, 0.05]], 'fill="@house14"');
  g += tree(q, -6, 8, 30, 1.25);
  // walls
  g += poly(q, [[0, 40, 0], [64, 40, 0], [64, 40, 30], [0, 40, 30]], 'fill="@house15"');
  g += poly(q, [[64, 0, 0], [64, 40, 0], [64, 40, 30], [64, 20, 52], [64, 0, 30]], 'fill="@house16"');
  g += poly(q, [[0, 40, 0], [64, 40, 0], [64, 40, 2.4], [0, 40, 2.4]], 'fill="@house17"') + poly(q, [[64, 0, 0], [64, 40, 0], [64, 40, 2.4], [64, 0, 2.4]], 'fill="@house18"');
  // windows (lit) and the door on the long wall
  const winY = (x0, x1, z0, z1) => poly(q, [[x0 - 0.8, 40, z0 - 0.8], [x1 + 0.8, 40, z0 - 0.8], [x1 + 0.8, 40, z1 + 0.8], [x0 - 0.8, 40, z1 + 0.8]], 'fill="@house19"')
    + poly(q, [[x0, 40, z0], [x1, 40, z0], [x1, 40, z1], [x0, 40, z1]], 'fill="url(#en_hWin)"')
    + `<polyline points="${P([q((x0 + x1) / 2, 40, z0), q((x0 + x1) / 2, 40, z1)])}" stroke="@house19" stroke-width="1.6" fill="none"/>`
    + `<polyline points="${P([q(x0, 40, (z0 + z1) / 2), q(x1, 40, (z0 + z1) / 2)])}" stroke="@house19" stroke-width="1.4" fill="none"/>`
    + poly(q, [[x0 - 1.2, 40, z0 - 1.6], [x1 + 1.2, 40, z0 - 1.6], [x1 + 1.2, 40, z0 - 0.6], [x0 - 1.2, 40, z0 - 0.6]], 'fill="@house17"');
  g += winY(7, 19, 10, 21) + winY(44, 56, 10, 21);
  const dg = q(30.5, 42, 0); g += `<ellipse cx="${dg[0]}" cy="${dg[1]}" rx="34" ry="16" fill="url(#en_hGlow)"/>`;
  g += poly(q, [[25.5, 40, 0], [35.5, 40, 0], [35.5, 40, 20], [25.5, 40, 20]], 'fill="@house19"');
  g += poly(q, [[26.5, 40, 0], [34.5, 40, 0], [34.5, 40, 19], [26.5, 40, 19]], 'fill="@house20"');
  g += poly(q, [[28, 40, 12], [33, 40, 12], [33, 40, 17], [28, 40, 17]], 'fill="url(#en_hWin)" opacity=".9"');
  const kn = q(33.2, 40, 9); g += `<circle cx="${kn[0]}" cy="${kn[1]}" r="1.3" fill="@house21"/>`;
  const lamp = q(37, 40, 15); g += `<circle cx="${lamp[0]}" cy="${lamp[1]}" r="2.2" fill="@house7"/><circle cx="${lamp[0]}" cy="${lamp[1]}" r="6" fill="url(#en_hGlow)"/>`;
  // windows on the gable end
  const winX = (y0, y1, z0, z1) => poly(q, [[64, y0 - 0.8, z0 - 0.8], [64, y1 + 0.8, z0 - 0.8], [64, y1 + 0.8, z1 + 0.8], [64, y0 - 0.8, z1 + 0.8]], 'fill="@house22"')
    + poly(q, [[64, y0, z0], [64, y1, z0], [64, y1, z1], [64, y0, z1]], 'fill="url(#en_hWin)"')
    + `<polyline points="${P([q(64, (y0 + y1) / 2, z0), q(64, (y0 + y1) / 2, z1)])}" stroke="@house22" stroke-width="1.4" fill="none"/>`;
  g += winX(8, 18, 10, 21) + winX(24, 34, 10, 21);
  const ov = q(64, 20, 38); g += `<circle cx="${ov[0]}" cy="${ov[1]}" r="5.5" fill="@house22"/><circle cx="${ov[0]}" cy="${ov[1]}" r="4" fill="url(#en_hWin)"/>`;
  // roof: the plane facing the viewer, its tiles and solar panels, and the gable boards
  const R = (x, y) => [x, y, 27 + (44 - y) * 1.125];
  g += poly(q, [[-3, 44, 27], [67, 44, 27], [67, 20, 54], [-3, 20, 54]], 'fill="url(#en_hRoof)"');
  for (let i = 1; i < 8; i++) { const y = 44 - i * 3; g += `<polyline points="${P([q(...R(-3, y)), q(...R(67, y))])}" stroke="@house23" stroke-width="1" fill="none"/>`; }
  g += poly(q, [R(6, 41), R(58, 41), R(58, 24), R(6, 24)], 'fill="@house24"');
  g += cells(q, R(7, 40.4), R(57, 40.4), R(57, 24.6), R(7, 24.6), 5, 2, 0.012, 'fill="url(#en_hPv)" stroke="@house25" stroke-width=".6"');
  for (let c2 = 0; c2 < 5; c2++) for (let r2 = 0; r2 < 2; r2++) { const x0 = 7 + c2 * 10 + 1, y0 = 40.4 - r2 * 7.9 - 0.6; g += `<polyline points="${P([q(...R(x0 + 4, y0)), q(...R(x0 + 4, y0 - 6.6))])}" stroke="@house26" stroke-width=".5" fill="none"/>`; }
  g += poly(q, [[-3, 44, 27], [67, 44, 27], [67, 44.6, 25.6], [-3, 44.6, 25.6]], 'fill="@house27"');
  g += poly(q, [[67, 44, 27], [67, 20, 54], [67, 20, 51.4], [67, 41.4, 27]], 'fill="@house28"');
  g += poly(q, [[67, 20, 54], [67, -4, 27], [67, -1.4, 27], [67, 20, 51.4]], 'fill="@house29"');
  g += `<polyline points="${P([q(-3, 20, 54), q(67, 20, 54)])}" stroke="@house30" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  // chimney
  g += box(q, 46, 27, 52, 33, 38, 60, A.house31, A.house32, A.house33);
  g += box(q, 45.4, 26.4, 52.6, 33.6, 60, 61.6, A.house34, A.house35, A.house36);
  g += tree(q, 74, 34, 26, 1.1) + tree(q, 70, 50, 20, 0.9);
  // bushes
  [[6, 44], [16, 44.5], [52, 44.5]].forEach(([x, y]) => { const p = q(x, y, 1.5); g += `<ellipse cx="${p[0]}" cy="${p[1]}" rx="7" ry="4.6" fill="@shared7"/><ellipse cx="${p[0] - 1.5}" cy="${p[1] - 1.5}" rx="4" ry="2.4" fill="@house37"/>`; });
  return paint(`<svg id="enHouseArt" width="524" height="268" viewBox="0 0 524 268" aria-hidden="true">${g}</svg>`);
}

/* ground-mounted solar array, the sun behind it */
export function solarArt(cols = 4, rows = 3) {
  cols = Math.max(2, Math.min(8, Math.round(cols) || 4)); rows = Math.max(1, Math.min(5, Math.round(rows) || 3));
  const s = 1.6, q = iso(44, 54, s);
  let g = `<defs><linearGradient id="en_sPv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="@solar1"/><stop offset=".55" stop-color="@solar2"/><stop offset="1" stop-color="@solar3"/></linearGradient>
    <radialGradient id="en_sSun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="@solar4"/><stop offset=".35" stop-color="@shared1" stop-opacity=".85"/><stop offset="1" stop-color="@shared1" stop-opacity="0"/></radialGradient>
    <linearGradient id="en_sGlint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="@solar5" stop-opacity=".35"/><stop offset=".4" stop-color="@solar5" stop-opacity="0"/></linearGradient></defs>`;
  g += `<g id="enSun"><circle cx="112" cy="20" r="26" fill="url(#en_sSun)"/><circle cx="112" cy="20" r="7" fill="@solar4"/></g>`;
  const sh = q(22, 18, 0); g += `<ellipse cx="${sh[0]}" cy="${sh[1] + 4}" rx="52" ry="14" fill="@solar6"/>`;
  [[3, 3], [41, 3]].forEach(([x, y]) => { const a = q(x, y, 0), b = q(x, y, 24.5); g += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="@solar7" stroke-width="2.4" stroke-linecap="round"/>`; });
  const A = [0, 0, 26], B = [44, 0, 26], C = [44, 26, 8], D = [0, 26, 8];
  g += poly(q, [D, C, [44, 26, 6.6], [0, 26, 6.6]], 'fill="@solar8"') + poly(q, [B, C, [44, 26, 6.6], [44, 0, 24.6]], 'fill="@solar9"');
  g += poly(q, [A, B, C, D], 'fill="@solar10"');
  g += '<g id="enArrPv">' + cells(q, [0.8, 0.8, 25.4], [43.2, 0.8, 25.4], [43.2, 25.2, 8.6], [0.8, 25.2, 8.6], cols, rows, 0.014, 'fill="url(#en_sPv)" stroke="@solar11" stroke-width=".5"') + '</g>';
  g += poly(q, [A, B, C, D], 'fill="url(#en_sGlint)"');
  [[3, 23.5], [41, 23.5]].forEach(([x, y]) => { const a = q(x, y, 0), b = q(x, y, 8.4); g += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="@solar12" stroke-width="2.6" stroke-linecap="round"/>`; });
  const j = q(40, 26, 4); g += `<rect x="${j[0] - 5}" y="${j[1]}" width="10" height="7" rx="1.5" fill="@solar13"/><circle cx="${j[0] + 2}" cy="${j[1] + 3.5}" r="1.3" fill="@solar14"/>`;
  return paint(`<svg class="art" width="140" height="120" viewBox="0 0 140 120" aria-hidden="true">${g}</svg>`);
}

/* the grid connection: a meter cabinet with its display, a warning sign and the cable to the street */
export function gridArt() {
  const s = 1.65, q = iso(52, 84, s);
  let g = `<defs><linearGradient id="en_gF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="@grid1"/><stop offset="1" stop-color="@grid2"/></linearGradient></defs>`;
  const sh = q(13, 9, 0); g += `<ellipse cx="${sh[0]}" cy="${sh[1] + 6}" rx="40" ry="12" fill="@shared4"/>`;
  // cable to the left, into the ground
  const c0 = q(4, 16, 2), c1 = q(-14, 16, 0); g += `<path d="M${c0[0]} ${c0[1]} Q${c0[0] - 14} ${c0[1] + 10} ${c1[0]} ${c1[1] + 4}" stroke="@grid3" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  g += box(q, -1, -1, 27, 17, 0, 3, A.grid4, A.grid5, A.grid6);
  g += box(q, 0, 0, 26, 16, 3, 44, A.grid7, 'url(#en_gF)', A.grid8);
  g += box(q, -1.2, -1.2, 27.2, 17.2, 44, 46.5, A.grid9, A.grid10, A.grid2);
  // door seam, handle, display window with readings, warning sign
  g += `<polyline points="${P([q(13, 16, 5), q(13, 16, 42)])}" stroke="@grid11" stroke-width="1" fill="none"/>`;
  g += poly(q, [[2, 16, 5], [24, 16, 5], [24, 16, 42], [2, 16, 42]], 'fill="none" stroke="@grid12" stroke-width="1"');
  const h1 = q(22, 16, 20), h2 = q(22, 16, 26); g += `<line x1="${h1[0]}" y1="${h1[1]}" x2="${h2[0]}" y2="${h2[1]}" stroke="@grid13" stroke-width="2.2" stroke-linecap="round"/>`;
  g += poly(q, [[4, 16, 28], [11.5, 16, 28], [11.5, 16, 38], [4, 16, 38]], 'fill="@grid14"');
  g += poly(q, [[5, 16, 31], [10.5, 16, 31], [10.5, 16, 36.5], [5, 16, 36.5]], 'fill="@grid15"');
  for (let i = 0; i < 3; i++) g += poly(q, [[5.8 + i * 1.6, 16, 32.4], [6.8 + i * 1.6, 16, 32.4], [6.8 + i * 1.6, 16, 35.2], [5.8 + i * 1.6, 16, 35.2]], 'fill="@solar14"');
  const dot = q(8, 16, 29.4); g += `<circle cx="${dot[0]}" cy="${dot[1]}" r="1.1" fill="@grid16"/>`;
  g += poly(q, [[5, 16, 10], [11, 16, 10], [8, 16, 17]], 'fill="@grid17" stroke="@grid18" stroke-width=".8"');
  const ex = q(8, 16, 12.4), ex2 = q(8, 16, 14.8); g += `<line x1="${ex[0]}" y1="${ex[1]}" x2="${ex2[0]}" y2="${ex2[1]}" stroke="@grid18" stroke-width="1.1"/>`;
  for (let i = 0; i < 5; i++) g += `<polyline points="${P([q(26, 3, 30 + i * 2.2), q(26, 13, 30 + i * 2.2)])}" stroke="@grid19" stroke-width="1" fill="none"/>`;
  return paint(`<svg class="art" width="130" height="124" viewBox="0 0 130 124" aria-hidden="true">${g}</svg>`);
}

/* the home battery: three stacked packs, a level window and a status light */
export function battArt() {
  const q = BQ;
  let g = `<defs><linearGradient id="en_bF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="@batt1"/><stop offset="1" stop-color="@batt2"/></linearGradient>
    <linearGradient id="en_bLv" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="@shared2"/><stop offset="1" stop-color="@solar14"/></linearGradient>
    <radialGradient id="en_bGl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="@solar14" stop-opacity=".55"/><stop offset="1" stop-color="@solar14" stop-opacity="0"/></radialGradient></defs>`;
  const sh = q(12, 7, 0); g += `<ellipse cx="${sh[0]}" cy="${sh[1] + 5}" rx="42" ry="12" fill="@grid19"/>`;
  g += box(q, -0.6, -0.6, 24.6, 14.6, 0, 2.4, A.batt3, A.batt4, A.batt5);
  [[2.4, 20], [20.4, 38], [38.4, 56]].forEach(([z0, z1]) => { g += box(q, 0, 0, 24, 14, z0, z1, A.batt6, 'url(#en_bF)', A.batt7); g += poly(q, [[0, 14, z1 - 0.7], [24, 14, z1 - 0.7], [24, 14, z1], [0, 14, z1]], 'fill="@batt8"'); });
  g += box(q, -0.4, -0.4, 24.4, 14.4, 56, 58.4, A.batt9, A.batt10, A.batt11);
  // level window with the charge, the status light and a glow
  g += poly(q, [[15, 14, 8], [21, 14, 8], [21, 14, 52], [15, 14, 52]], 'fill="@batt12"');
  g += `<polygon id="enBLv" points="${battLevel(0)}" fill="url(#en_bLv)"/>`;
  [20, 38].forEach((z) => { g += `<polyline points="${P([q(15, 14, z), q(21, 14, z)])}" stroke="@batt12" stroke-width="1.2" fill="none"/>`; });
  const led = q(4, 14, 51); g += `<circle cx="${led[0]}" cy="${led[1]}" r="7" fill="url(#en_bGl)"/><circle cx="${led[0]}" cy="${led[1]}" r="1.8" fill="@solar14"/>`;
  for (let i = 0; i < 6; i++) g += `<polyline points="${P([q(24, 3, 26 + i * 1.8), q(24, 11, 26 + i * 1.8)])}" stroke="@grid12" stroke-width="1" fill="none"/>`;
  return paint(`<svg class="art" width="130" height="150" viewBox="0 0 130 150" aria-hidden="true">${g}</svg>`);
}


const BQ = iso(58, 112, 1.75);
/* the battery's level window, filled to soc % (0..100) */
export function battLevel(soc) { const top = 8.6 + 43.4 * Math.max(0, Math.min(100, soc || 0)) / 100; return P([[15.6, 14, 8.6], [20.4, 14, 8.6], [20.4, 14, top], [15.6, 14, top]].map((p) => BQ(...p))); }
