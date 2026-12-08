/* The Energy page's drawings, drawn in code as isometric pictures: the house on its disc (with the ring that shows
   where its power comes from), a ground-mounted solar array, the grid meter cabinet and the home battery.
   Like the Living room drawing they keep their own palette in every theme. Live parts have ids the page updates:
   enRgS / enRgB / enRgG (ring arcs), enSun and enArrPv (dimmed with no sun), enBLv (battery level). */
const RING = ['#ffc247', '#7da24a', '#4f8fd6']; /* solar, battery, grid */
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
  return `<ellipse cx="${b[0]}" cy="${b[1]}" rx="${9 * k}" ry="${4.5 * k}" fill="rgba(40,30,20,.18)"/>`
    + `<line x1="${b[0]}" y1="${b[1]}" x2="${t[0]}" y2="${t[1]}" stroke="#6b4f3a" stroke-width="${2.4 * k}" stroke-linecap="round"/>`
    + `<circle cx="${t[0] - 3 * k}" cy="${t[1] - 6 * k}" r="${8 * k}" fill="#4f7d4a"/>`
    + `<circle cx="${t[0] + 4 * k}" cy="${t[1] - 9 * k}" r="${7 * k}" fill="#5d8e55"/>`
    + `<circle cx="${t[0]}" cy="${t[1] - 15 * k}" r="${6.5 * k}" fill="#6a9c5f"/>`
    + `<circle cx="${t[0] - 2 * k}" cy="${t[1] - 16 * k}" r="${2.5 * k}" fill="rgba(255,255,255,.18)"/>`;
}

/* the house on its disc, with the ring of where its power comes from (shares: [[colour, fraction]]) */
export function houseArt() {
  const s = 2.15, ox = 240, oy = 112, q = iso(ox, oy, s);
  const c = q(32, 20, 0), rx = 52 * s * 1.2247, ry = 52 * s * 0.7071;
  let g = `<defs>
    <radialGradient id="en_hDisc" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fffaf2" stop-opacity=".75"/><stop offset="1" stop-color="#e9dccb" stop-opacity=".35"/></radialGradient>
    <linearGradient id="en_hRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4d48"/><stop offset="1" stop-color="#3f3532"/></linearGradient>
    <linearGradient id="en_hPv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3d6694"/><stop offset="1" stop-color="#263f63"/></linearGradient>
    <radialGradient id="en_hWin" cx="50%" cy="60%" r="70%"><stop offset="0" stop-color="#ffe3a8"/><stop offset="1" stop-color="#f3b45c"/></radialGradient>
    <radialGradient id="en_hGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf87" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf87" stop-opacity="0"/></radialGradient>
  </defs>`;
  g += `<ellipse cx="${c[0]}" cy="${c[1] + 10}" rx="${rx + 8}" ry="${ry + 8}" fill="rgba(60,40,28,.16)"/>`;
  g += `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="url(#en_hDisc)" stroke="rgba(255,255,255,.7)" stroke-width="1.5"/>`;
  // the ring: each source an arc, by share
  g += `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(31,26,23,.08)" stroke-width="11"/>`;
  ['enRgS', 'enRgB', 'enRgG'].forEach((id, i) => { g += `<ellipse id="${id}" cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="none" stroke="${RING[i]}" stroke-width="11" pathLength="100" stroke-dasharray="0 100"/>`; });
  // garden path and a glow at the door
  g += poly(q, [[27, 40, 0], [34, 40, 0], [37, 70, 0], [25, 70, 0]], 'fill="rgba(255,255,255,.55)"');
  for (let i = 0; i < 5; i++) g += poly(q, [[27 + i * 0.4, 44 + i * 5.4, 0.05], [34 + i * 0.6, 44 + i * 5.4, 0.05], [34.3 + i * 0.6, 47.6 + i * 5.4, 0.05], [26.6 + i * 0.4, 47.6 + i * 5.4, 0.05]], 'fill="rgba(160,140,120,.28)"');
  g += tree(q, -6, 8, 30, 1.25);
  // walls
  g += poly(q, [[0, 40, 0], [64, 40, 0], [64, 40, 30], [0, 40, 30]], 'fill="#f7eddd"');
  g += poly(q, [[64, 0, 0], [64, 40, 0], [64, 40, 30], [64, 20, 52], [64, 0, 30]], 'fill="#e3d4bf"');
  g += poly(q, [[0, 40, 0], [64, 40, 0], [64, 40, 2.4], [0, 40, 2.4]], 'fill="#cdbca6"') + poly(q, [[64, 0, 0], [64, 40, 0], [64, 40, 2.4], [64, 0, 2.4]], 'fill="#b9a890"');
  // windows (lit) and the door on the long wall
  const winY = (x0, x1, z0, z1) => poly(q, [[x0 - 0.8, 40, z0 - 0.8], [x1 + 0.8, 40, z0 - 0.8], [x1 + 0.8, 40, z1 + 0.8], [x0 - 0.8, 40, z1 + 0.8]], 'fill="#fffdf8"')
    + poly(q, [[x0, 40, z0], [x1, 40, z0], [x1, 40, z1], [x0, 40, z1]], 'fill="url(#en_hWin)"')
    + `<polyline points="${P([q((x0 + x1) / 2, 40, z0), q((x0 + x1) / 2, 40, z1)])}" stroke="#fffdf8" stroke-width="1.6" fill="none"/>`
    + `<polyline points="${P([q(x0, 40, (z0 + z1) / 2), q(x1, 40, (z0 + z1) / 2)])}" stroke="#fffdf8" stroke-width="1.4" fill="none"/>`
    + poly(q, [[x0 - 1.2, 40, z0 - 1.6], [x1 + 1.2, 40, z0 - 1.6], [x1 + 1.2, 40, z0 - 0.6], [x0 - 1.2, 40, z0 - 0.6]], 'fill="#cdbca6"');
  g += winY(7, 19, 10, 21) + winY(44, 56, 10, 21);
  const dg = q(30.5, 42, 0); g += `<ellipse cx="${dg[0]}" cy="${dg[1]}" rx="34" ry="16" fill="url(#en_hGlow)"/>`;
  g += poly(q, [[25.5, 40, 0], [35.5, 40, 0], [35.5, 40, 20], [25.5, 40, 20]], 'fill="#fffdf8"');
  g += poly(q, [[26.5, 40, 0], [34.5, 40, 0], [34.5, 40, 19], [26.5, 40, 19]], 'fill="#7a5a43"');
  g += poly(q, [[28, 40, 12], [33, 40, 12], [33, 40, 17], [28, 40, 17]], 'fill="url(#en_hWin)" opacity=".9"');
  const kn = q(33.2, 40, 9); g += `<circle cx="${kn[0]}" cy="${kn[1]}" r="1.3" fill="#e8c27a"/>`;
  const lamp = q(37, 40, 15); g += `<circle cx="${lamp[0]}" cy="${lamp[1]}" r="2.2" fill="#ffe3a8"/><circle cx="${lamp[0]}" cy="${lamp[1]}" r="6" fill="url(#en_hGlow)"/>`;
  // windows on the gable end
  const winX = (y0, y1, z0, z1) => poly(q, [[64, y0 - 0.8, z0 - 0.8], [64, y1 + 0.8, z0 - 0.8], [64, y1 + 0.8, z1 + 0.8], [64, y0 - 0.8, z1 + 0.8]], 'fill="#f4ead9"')
    + poly(q, [[64, y0, z0], [64, y1, z0], [64, y1, z1], [64, y0, z1]], 'fill="url(#en_hWin)"')
    + `<polyline points="${P([q(64, (y0 + y1) / 2, z0), q(64, (y0 + y1) / 2, z1)])}" stroke="#f4ead9" stroke-width="1.4" fill="none"/>`;
  g += winX(8, 18, 10, 21) + winX(24, 34, 10, 21);
  const ov = q(64, 20, 38); g += `<circle cx="${ov[0]}" cy="${ov[1]}" r="5.5" fill="#f4ead9"/><circle cx="${ov[0]}" cy="${ov[1]}" r="4" fill="url(#en_hWin)"/>`;
  // roof: the plane facing the viewer, its tiles and solar panels, and the gable boards
  const R = (x, y) => [x, y, 27 + (44 - y) * 1.125];
  g += poly(q, [[-3, 44, 27], [67, 44, 27], [67, 20, 54], [-3, 20, 54]], 'fill="url(#en_hRoof)"');
  for (let i = 1; i < 8; i++) { const y = 44 - i * 3; g += `<polyline points="${P([q(...R(-3, y)), q(...R(67, y))])}" stroke="rgba(255,255,255,.07)" stroke-width="1" fill="none"/>`; }
  g += poly(q, [R(6, 41), R(58, 41), R(58, 24), R(6, 24)], 'fill="rgba(20,16,14,.35)"');
  g += cells(q, R(7, 40.4), R(57, 40.4), R(57, 24.6), R(7, 24.6), 5, 2, 0.012, 'fill="url(#en_hPv)" stroke="#8fb0d8" stroke-width=".6"');
  for (let c2 = 0; c2 < 5; c2++) for (let r2 = 0; r2 < 2; r2++) { const x0 = 7 + c2 * 10 + 1, y0 = 40.4 - r2 * 7.9 - 0.6; g += `<polyline points="${P([q(...R(x0 + 4, y0)), q(...R(x0 + 4, y0 - 6.6))])}" stroke="rgba(143,176,216,.45)" stroke-width=".5" fill="none"/>`; }
  g += poly(q, [[-3, 44, 27], [67, 44, 27], [67, 44.6, 25.6], [-3, 44.6, 25.6]], 'fill="#2b2421"');
  g += poly(q, [[67, 44, 27], [67, 20, 54], [67, 20, 51.4], [67, 41.4, 27]], 'fill="#3a312d"');
  g += poly(q, [[67, 20, 54], [67, -4, 27], [67, -1.4, 27], [67, 20, 51.4]], 'fill="#302824"');
  g += `<polyline points="${P([q(-3, 20, 54), q(67, 20, 54)])}" stroke="#6b5d57" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  // chimney
  g += box(q, 46, 27, 52, 33, 38, 60, '#8a7d76', '#a2938a', '#7d706a');
  g += box(q, 45.4, 26.4, 52.6, 33.6, 60, 61.6, '#9c8e86', '#b5a69c', '#8c7f78');
  g += tree(q, 74, 34, 26, 1.1) + tree(q, 70, 50, 20, 0.9);
  // bushes
  [[6, 44], [16, 44.5], [52, 44.5]].forEach(([x, y]) => { const p = q(x, y, 1.5); g += `<ellipse cx="${p[0]}" cy="${p[1]}" rx="7" ry="4.6" fill="#5d8e55"/><ellipse cx="${p[0] - 1.5}" cy="${p[1] - 1.5}" rx="4" ry="2.4" fill="#6fa564"/>`; });
  return `<svg id="enHouseArt" width="524" height="268" viewBox="0 0 524 268" aria-hidden="true">${g}</svg>`;
}

/* ground-mounted solar array, the sun behind it */
export function solarArt(cols = 4, rows = 3) {
  cols = Math.max(2, Math.min(8, Math.round(cols) || 4)); rows = Math.max(1, Math.min(5, Math.round(rows) || 3));
  const s = 1.6, q = iso(44, 54, s);
  let g = `<defs><linearGradient id="en_sPv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a79ad"/><stop offset=".55" stop-color="#2d4c75"/><stop offset="1" stop-color="#22395a"/></linearGradient>
    <radialGradient id="en_sSun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".35" stop-color="#ffc247" stop-opacity=".85"/><stop offset="1" stop-color="#ffc247" stop-opacity="0"/></radialGradient>
    <linearGradient id="en_sGlint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  g += `<g id="enSun"><circle cx="112" cy="20" r="26" fill="url(#en_sSun)"/><circle cx="112" cy="20" r="7" fill="#ffe7a8"/></g>`;
  const sh = q(22, 18, 0); g += `<ellipse cx="${sh[0]}" cy="${sh[1] + 4}" rx="52" ry="14" fill="rgba(40,30,20,.16)"/>`;
  [[3, 3], [41, 3]].forEach(([x, y]) => { const a = q(x, y, 0), b = q(x, y, 24.5); g += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#6f6863" stroke-width="2.4" stroke-linecap="round"/>`; });
  const A = [0, 0, 26], B = [44, 0, 26], C = [44, 26, 8], D = [0, 26, 8];
  g += poly(q, [D, C, [44, 26, 6.6], [0, 26, 6.6]], 'fill="#9aa3ad"') + poly(q, [B, C, [44, 26, 6.6], [44, 0, 24.6]], 'fill="#7e8790"');
  g += poly(q, [A, B, C, D], 'fill="#d9dee3"');
  g += '<g id="enArrPv">' + cells(q, [0.8, 0.8, 25.4], [43.2, 0.8, 25.4], [43.2, 25.2, 8.6], [0.8, 25.2, 8.6], cols, rows, 0.014, 'fill="url(#en_sPv)" stroke="#9cc0e6" stroke-width=".5"') + '</g>';
  g += poly(q, [A, B, C, D], 'fill="url(#en_sGlint)"');
  [[3, 23.5], [41, 23.5]].forEach(([x, y]) => { const a = q(x, y, 0), b = q(x, y, 8.4); g += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#5d5752" stroke-width="2.6" stroke-linecap="round"/>`; });
  const j = q(40, 26, 4); g += `<rect x="${j[0] - 5}" y="${j[1]}" width="10" height="7" rx="1.5" fill="#4a4440"/><circle cx="${j[0] + 2}" cy="${j[1] + 3.5}" r="1.3" fill="#b9dc8a"/>`;
  return `<svg class="art" width="140" height="120" viewBox="0 0 140 120" aria-hidden="true">${g}</svg>`;
}

/* the grid connection: a meter cabinet with its display, a warning sign and the cable to the street */
export function gridArt() {
  const s = 1.65, q = iso(52, 84, s);
  let g = `<defs><linearGradient id="en_gF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#857d74"/><stop offset="1" stop-color="#6a635b"/></linearGradient></defs>`;
  const sh = q(13, 9, 0); g += `<ellipse cx="${sh[0]}" cy="${sh[1] + 6}" rx="40" ry="12" fill="rgba(40,30,20,.18)"/>`;
  // cable to the left, into the ground
  const c0 = q(4, 16, 2), c1 = q(-14, 16, 0); g += `<path d="M${c0[0]} ${c0[1]} Q${c0[0] - 14} ${c0[1] + 10} ${c1[0]} ${c1[1] + 4}" stroke="#3d3833" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  g += box(q, -1, -1, 27, 17, 0, 3, '#5a544e', '#4c4742', '#403b37');
  g += box(q, 0, 0, 26, 16, 3, 44, '#958c82', 'url(#en_gF)', '#5c554e');
  g += box(q, -1.2, -1.2, 27.2, 17.2, 44, 46.5, '#a39a90', '#7d756d', '#6a635b');
  // door seam, handle, display window with readings, warning sign
  g += `<polyline points="${P([q(13, 16, 5), q(13, 16, 42)])}" stroke="rgba(0,0,0,.22)" stroke-width="1" fill="none"/>`;
  g += poly(q, [[2, 16, 5], [24, 16, 5], [24, 16, 42], [2, 16, 42]], 'fill="none" stroke="rgba(0,0,0,.18)" stroke-width="1"');
  const h1 = q(22, 16, 20), h2 = q(22, 16, 26); g += `<line x1="${h1[0]}" y1="${h1[1]}" x2="${h2[0]}" y2="${h2[1]}" stroke="#c9c2b8" stroke-width="2.2" stroke-linecap="round"/>`;
  g += poly(q, [[4, 16, 28], [11.5, 16, 28], [11.5, 16, 38], [4, 16, 38]], 'fill="#f1ece4"');
  g += poly(q, [[5, 16, 31], [10.5, 16, 31], [10.5, 16, 36.5], [5, 16, 36.5]], 'fill="#22302a"');
  for (let i = 0; i < 3; i++) g += poly(q, [[5.8 + i * 1.6, 16, 32.4], [6.8 + i * 1.6, 16, 32.4], [6.8 + i * 1.6, 16, 35.2], [5.8 + i * 1.6, 16, 35.2]], 'fill="#b9dc8a"');
  const dot = q(8, 16, 29.4); g += `<circle cx="${dot[0]}" cy="${dot[1]}" r="1.1" fill="#ff8a4a"/>`;
  g += poly(q, [[5, 16, 10], [11, 16, 10], [8, 16, 17]], 'fill="#f2c230" stroke="#2a2420" stroke-width=".8"');
  const ex = q(8, 16, 12.4), ex2 = q(8, 16, 14.8); g += `<line x1="${ex[0]}" y1="${ex[1]}" x2="${ex2[0]}" y2="${ex2[1]}" stroke="#2a2420" stroke-width="1.1"/>`;
  for (let i = 0; i < 5; i++) g += `<polyline points="${P([q(26, 3, 30 + i * 2.2), q(26, 13, 30 + i * 2.2)])}" stroke="rgba(0,0,0,.28)" stroke-width="1" fill="none"/>`;
  return `<svg class="art" width="130" height="124" viewBox="0 0 130 124" aria-hidden="true">${g}</svg>`;
}

/* the home battery: three stacked packs, a level window and a status light */
export function battArt() {
  const q = BQ;
  let g = `<defs><linearGradient id="en_bF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4efe7"/><stop offset="1" stop-color="#ddd4c8"/></linearGradient>
    <linearGradient id="en_bLv" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7da24a"/><stop offset="1" stop-color="#b9dc8a"/></linearGradient>
    <radialGradient id="en_bGl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#b9dc8a" stop-opacity=".55"/><stop offset="1" stop-color="#b9dc8a" stop-opacity="0"/></radialGradient></defs>`;
  const sh = q(12, 7, 0); g += `<ellipse cx="${sh[0]}" cy="${sh[1] + 5}" rx="42" ry="12" fill="rgba(0,0,0,.28)"/>`;
  g += box(q, -0.6, -0.6, 24.6, 14.6, 0, 2.4, '#5a534d', '#4a443f', '#3e3935');
  [[2.4, 20], [20.4, 38], [38.4, 56]].forEach(([z0, z1]) => { g += box(q, 0, 0, 24, 14, z0, z1, '#f7f2ea', 'url(#en_bF)', '#c9beb1'); g += poly(q, [[0, 14, z1 - 0.7], [24, 14, z1 - 0.7], [24, 14, z1], [0, 14, z1]], 'fill="rgba(0,0,0,.12)"'); });
  g += box(q, -0.4, -0.4, 24.4, 14.4, 56, 58.4, '#ece5db', '#d6ccbf', '#bfb3a5');
  // level window with the charge, the status light and a glow
  g += poly(q, [[15, 14, 8], [21, 14, 8], [21, 14, 52], [15, 14, 52]], 'fill="#2a2421"');
  g += `<polygon id="enBLv" points="${battLevel(0)}" fill="url(#en_bLv)"/>`;
  [20, 38].forEach((z) => { g += `<polyline points="${P([q(15, 14, z), q(21, 14, z)])}" stroke="#2a2421" stroke-width="1.2" fill="none"/>`; });
  const led = q(4, 14, 51); g += `<circle cx="${led[0]}" cy="${led[1]}" r="7" fill="url(#en_bGl)"/><circle cx="${led[0]}" cy="${led[1]}" r="1.8" fill="#b9dc8a"/>`;
  for (let i = 0; i < 6; i++) g += `<polyline points="${P([q(24, 3, 26 + i * 1.8), q(24, 11, 26 + i * 1.8)])}" stroke="rgba(0,0,0,.18)" stroke-width="1" fill="none"/>`;
  return `<svg class="art" width="130" height="150" viewBox="0 0 130 150" aria-hidden="true">${g}</svg>`;
}


const BQ = iso(58, 112, 1.75);
/* the battery's level window, filled to soc % (0..100) */
export function battLevel(soc) { const top = 8.6 + 43.4 * Math.max(0, Math.min(100, soc || 0)) / 100; return P([[15.6, 14, 8.6], [20.4, 14, 8.6], [20.4, 14, top], [15.6, 14, top]].map((p) => BQ(...p))); }
