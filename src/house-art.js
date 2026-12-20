/* The Home house drawing's markup, built from the plan (src/house-geom.js): the plot with its gardens and driveway,
   each floor with its walls, windows, doors, floors and furniture, the floors pulled apart, the roof lifted above with
   its solar panels, and the inverter and batteries on an outside wall. Colours come from HOUSE_ART, live parts from ENERGY.
   Live ids the page updates: hsGlow-<floor>-<room> (presence glow), hsPv-<n> (panels), hsBar-<n> (battery level),
   hsLed (inverter light); hsBatHit and hsPvHit are the tap areas. */
import { HOUSE_ART as A, ENERGY } from './theme/fixed.js';
import { wallPieces, furnitureFor, project, fitBox, WALL_H, ROOF_LIFT, ROOF_RISE } from './house-geom.js';

const MAT = {
  white: [A.white, A.whiteL, A.whiteR], wood: [A.wood2, A.wood2L, A.wood2R], dark: [A.dark, A.darkL, A.darkR], sofa: [A.sofa, A.sofaL, A.sofaR],
  blanket: [A.blanket, A.blanketL, A.blanketR], step: [A.wood, A.wood2L, A.wood2R],
};
const TAP = 57; /* drawing units: 44 screen px at the tablet's scale (620 px for 800 units) */

/* plan -> { svg, bounds, rooms, kit, panels }; box: where the drawing must fit, in the stage's viewBox units */
export function houseSvg(plan, box) {
  const first = draw(plan, (x, y, z) => project(x, y, z), 1);
  const f = fitBox(first.pts, box);
  const out = draw(plan, (x, y, z) => { const p = project(x, y, z); return [p[0] * f.k + f.dx, p[1] * f.k + f.dy]; }, f.k);
  const xs = out.pts.map((p) => p[0]), ys = out.pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { svg: out.svg, bounds: { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }, rooms: out.rooms, kit: out.kit, panels: out.panels };
}

function draw(plan, q, k) {
  const u = plan.unit, pts = [];
  const Q = (x, y, z) => { const p = q(x, y, z); pts.push(p); return p; };
  const fmt = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  const poly = (P, a) => `<polygon points="${P.map((p) => fmt(Q(...p))).join(' ')}" ${a || ''}/>`;
  const box = (x0, y0, x1, y1, z0, z1, c, a) =>
    poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], `fill="${c[1]}" ${a || ''}`) +
    poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], `fill="${c[2]}" ${a || ''}`) +
    poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], `fill="${c[0]}" ${a || ''}`);
  const flat = (x0, y0, x1, y1, z, a) => poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], a);
  const ell = (x, y, z, rx, ry, a) => { const c = Q(x, y, z); pts.push([c[0] - rx * k, c[1] - ry * k], [c[0] + rx * k, c[1] + ry * k]); return `<ellipse cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="${(rx * k).toFixed(1)}" ry="${(ry * k).toFixed(1)}" ${a || ''}/>`; };
  const line = (a, b, at) => { const A1 = Q(...a), B1 = Q(...b); return `<line x1="${A1[0].toFixed(1)}" y1="${A1[1].toFixed(1)}" x2="${B1[0].toFixed(1)}" y2="${B1[1].toFixed(1)}" ${at}/>`; };
  const hit = (ps, id, label) => {
    const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]); let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (x1 - x0 < TAP) { const c = (x0 + x1) / 2; x0 = c - TAP / 2; x1 = c + TAP / 2; }
    if (y1 - y0 < TAP) { const c = (y0 + y1) / 2; y0 = c - TAP / 2; y1 = c + TAP / 2; }
    return `<rect id="${id}" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(y1 - y0).toFixed(1)}" fill="transparent" role="button" tabindex="0" aria-label="${label}" style="cursor:pointer"/>`;
  };
  const tree = (x, y, s) => box(x - .07 * u, y - .07 * u, x + .07 * u, y + .07 * u, 0, .9 * u * s, [A.trunk, A.trunk, A.trunkR]) + ell(x, y, 1.25 * u * s, .8 * u * s, .7 * u * s, `fill="${A.leaf}"`) + ell(x - .1 * u, y - .1 * u, 1.5 * u * s, .5 * u * s, .42 * u * s, `fill="${A.leafLight}" opacity=".8"`);
  const fence = (x0, y0, x1, y1) => { let s = ''; const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (.5 * u))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; s += box(x - .04 * u, y - .04 * u, x + .04 * u, y + .04 * u, -.28 * u, .3 * u, [A.fence, A.fenceL, A.fenceR]); } return s; };

  const g0 = plan.floors[plan.anchor].outline, top = plan.floors[plan.floors.length - 1], P0 = plan.plot;
  const yard = !plan.floors.some((f) => f.level < 0); /* a basement would sit over the front garden on screen: no garden, driveway or trees */
  const xL = g0.x0 - (P0.driveway === 'left' ? 3.4 * u : .6 * u), xR = g0.x1 + (P0.driveway === 'right' ? 3.4 * u : .6 * u);
  const yB = g0.y0 - (P0.back > 0 ? P0.back : .6 * u), yF = g0.y1 + (P0.front > 0 ? P0.front : .6 * u);
  let s = `<defs><radialGradient id="hsLightG"><stop offset="0" stop-color="${A.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${A.glow}" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="hsShadowG"><stop offset="0" stop-color="${A.shadow}" stop-opacity=".28"/><stop offset="1" stop-color="${A.shadow}" stop-opacity="0"/></radialGradient></defs>`;
  s += ell((xL + xR) / 2, (yB + yF) / 2, -1.4 * u, (xR - xL + yF - yB) * .55, (xR - xL + yF - yB) * .22, 'fill="url(#hsShadowG)"');

  // the plot: soil, lawn, patio, path, flower bed, fences
  if (yard) {
  s += '<g data-part="plot">' + box(xL, yB, xR, yF, -.62 * u, -.42 * u, [A.soil, A.soilL, A.soilR]) + box(xL, yB, xR, yF, -.42 * u, -.28 * u, [A.grass, A.grassL, A.grassR]);
  if (P0.back > 0) {
    const pd = Math.min(1.8 * u, P0.back * .4);
    s += flat(g0.x0, g0.y0 - pd, g0.x1, g0.y0, -.27 * u, `fill="${A.patio}"`);
    for (let t = .6 * u; t < g0.x1 - g0.x0; t += .6 * u) s += line([g0.x0 + t, g0.y0 - pd, -.27 * u], [g0.x0 + t, g0.y0, -.27 * u], `stroke="${A.patioLine}" stroke-width=".8"`);
    if (P0.back > 2.5 * u) {
      const sx = g0.x0 + (g0.x1 - g0.x0) * .75;
      for (let i = 0; i < 4; i++) { const y = g0.y0 - pd - .5 * u - i * .7 * u; if (y - .4 * u > yB) s += flat(sx, y - .4 * u, sx + .7 * u, y, -.27 * u, `fill="${A.path}"`); }
      s += box(g0.x0 + .2 * u, yB + .3 * u, g0.x0 + 1.6 * u, yB + 1 * u, -.28 * u, -.16 * u, [A.bed, A.bedL, A.bedR]);
      [[.5, .6, A.flowerA], [.9, .7, A.flowerB], [1.25, .55, A.flowerC]].forEach(([a, b, c]) => { s += ell(g0.x0 + a * u, yB + b * u, -.08 * u, .24 * u, .19 * u, `fill="${c}"`); });
    }
    s += fence(xL, yB, xR, yB) + fence(xL, yB, xL, g0.y0 - pd) + fence(xR, yB, xR, g0.y0 - pd);
  }
  plan.openings.filter((o) => o.floor === plan.floors[plan.anchor].level && o.side === 'front' && o.type === 'door').forEach((o) => { s += flat(o.from, g0.y1, o.to, yF, -.27 * u, `fill="${A.path}"`); });
  s += '</g>';
  if (P0.driveway !== 'none') {
    const a = P0.driveway === 'left' ? g0.x0 - 3.1 * u : g0.x1 + .25 * u, b = a + 2.85 * u, y0 = P0.back > 0 ? g0.y0 - Math.min(1.2 * u, P0.back) : g0.y0;
    s += `<g data-part="drive">` + flat(a, y0, b, yF, -.27 * u, `fill="${A.drive}"`);
    for (let t = y0 + .6 * u; t < yF; t += .6 * u) s += line([a, t, -.27 * u], [b, t, -.27 * u], `stroke="${A.driveLine}" stroke-width=".8"`);
    s += '</g>';
  }
  if (P0.back >= 3 * u) s += tree(g0.x0 + 1.2 * u, yB + 1.8 * u, 1) + tree(xR - .3 * u, yB + .8 * u, .85);
  }

  // inverter and batteries
  let kit = null, kitSvg = '', hits = ''; /* tap areas go last, above everything drawn */
  if (plan.kit) {
    const K = plan.kit, o = { back: [K.at, g0.y0, 1, 0, 0, -1], front: [K.at, g0.y1, 1, 0, 0, 1], left: [g0.x0, K.at, 0, 1, -1, 0], right: [g0.x1, K.at, 0, 1, 1, 0] }[K.side];
    const L = (a, t) => [o[0] + o[2] * a + o[4] * t, o[1] + o[3] * a + o[5] * t];
    const kbox = (a0, a1, t0, t1, z0, z1, c) => { const p = L(a0, t0), r = L(a1, t1); return box(Math.min(p[0], r[0]), Math.min(p[1], r[1]), Math.max(p[0], r[0]), Math.max(p[1], r[1]), z0, z1, c); };
    const start = pts.length; let ledSvg = '';
    kitSvg = '<g data-part="kit">';
    if (K.inverter) {
      kitSvg += kbox(0, .9 * u, .02 * u, .28 * u, .35 * u, 1.4 * u, [A.kitT, A.kitL, A.kitR]);
      const lp = L(.78 * u, .29 * u); ledSvg = ell(lp[0], lp[1], 1.22 * u, .1 * u, .1 * u, `id="hsLed" fill="${ENERGY.battIdle}"`);
    }
    const cabs = [];
    if (K.batt) for (let i = 0; i < K.packs; i++) {
      const a0 = (K.inverter ? 1.2 * u : 0) + i * .7 * u, a1 = a0 + .55 * u;
      if (K.inverter && i === 0) { const c1 = L(.9 * u, .15 * u), c2 = L(a0, .15 * u); kitSvg += line([c1[0], c1[1], .5 * u], [c2[0], c2[1], .5 * u], `stroke="${A.cable}" stroke-width="2"`); }
      kitSvg += kbox(a0, a1, .02 * u, .62 * u, -.27 * u, 1.2 * u, [A.kitT, A.kitL, A.kitR]);
      // the level strip on the face the viewer sees: the side face for back and right, the outer face for front and left
      const p = L(a0, .02 * u), r = L(a1, .62 * u), x1 = Math.max(p[0], r[0]), y1 = Math.max(p[1], r[1]), x0 = Math.min(p[0], r[0]), y0 = Math.min(p[1], r[1]);
      const onX = K.side === 'back' || K.side === 'right', z0 = -.1 * u, z1 = 1.0 * u;
      const b0 = onX ? [x1, y0 + (y1 - y0) * .2, z0] : [x0 + (x1 - x0) * .2, y1, z0], b1 = onX ? [x1, y0 + (y1 - y0) * .8, z0] : [x0 + (x1 - x0) * .8, y1, z0];
      const s0 = Q(...b0), s1 = Q(...b1), top0 = Q(b0[0], b0[1], z1);
      const id = 'hsBar-' + i;
      kitSvg += poly([b0, b1, [b1[0], b1[1], z1], [b0[0], b0[1], z1]], `fill="${A.kitL}"`) + `<polygon id="${id}" points="${fmt(s0)} ${fmt(s1)} ${fmt(s1)} ${fmt(s0)}" fill="${ENERGY.battIdle}"/>`;
      cabs.push({ barId: id, base: [s0, s1], hpx: Math.abs(s0[1] - top0[1]) });
    }
    kitSvg += ledSvg;
    const kp = pts.slice(start);
    hits += K.batt ? hit(kp, 'hsBatHit', 'Battery') : '';
    kitSvg += '</g>';
    kit = { cabinets: cabs, ledId: K.inverter ? 'hsLed' : null, hitId: K.batt ? 'hsBatHit' : null };
  }

  // the floors
  const rooms = [];
  plan.floors.forEach((fl, fi) => {
    const z = fl.z, o = fl.outline;
    s += '<g data-part="slab">' + box(o.x0, o.y0, o.x1, o.y1, z - .28 * u, z, [A.slabT, A.slabL, A.slabR]) + '</g>';
    fl.rooms.forEach((r, ri) => {
      if (plan.empty) { s += flat(r.x, r.y, r.x + r.w, r.y + r.d, z, `fill="${A.hall}"`); return; }
      const t = r.type, tiled = ['kitchen', 'utility', 'toilet', 'bathroom'].includes(t);
      const fill = typeof r.colour === 'string' && r.colour ? r.colour : t === 'bathroom' ? A.bath : tiled ? A.tile : ['hall', 'landing', 'stairs', 'storage'].includes(t) ? A.hall : A.wood;
      s += flat(r.x, r.y, r.x + r.w, r.y + r.d, z, `fill="${fill}"`);
      const ln = tiled ? A.tileLine : A.woodLine, st = (tiled ? .5 : .35) * u;
      for (let y = r.y + st; y < r.y + r.d - .01 * u; y += st) s += line([r.x, y, z], [r.x + r.w, y, z], `stroke="${ln}" stroke-width=".8"`);
      if (tiled) for (let x = r.x + st; x < r.x + r.w - .01 * u; x += st) s += line([x, r.y, z], [x, r.y + r.d, z], `stroke="${ln}" stroke-width=".8"`);
      const id = `hsGlow-${fi}-${ri}`;
      s += ell(r.x + r.w / 2, r.y + r.d / 2, z + .01 * u, (r.w + r.d) * .31, (r.w + r.d) * .17, `id="${id}" fill="url(#hsLightG)" opacity="0" pointer-events="none"`);
      const c = q(r.x + r.w / 2, r.y + r.d / 2, z + 1.2 * u);
      /* the label point: raised above the room's back wall; in the basement, on its own floor (raised, it would land on the ground floor) */
      const l = fl.level < 0 ? q(r.x + r.w / 2, r.y + r.d / 2, z) : q(r.x + r.w / 2, r.y, z + (WALL_H + .55) * u);
      rooms.push({ floor: fi, index: ri, cx: c[0], cy: c[1], lx: l[0], ly: l[1], glowId: id, room: r });
    });
    // walls, furniture and older furniture boxes, back to front
    const items = [];
    const T = .08 * u;
    wallPieces(fl, plan, fl.level).forEach((w) => {
      if (w.kind === 'door') return;
      const h = w.y0 === w.y1, x0 = h ? w.x0 : w.x0 - T, x1 = h ? w.x1 : w.x0 + T, y0 = h ? w.y0 - T : w.y0, y1 = h ? w.y0 + T : w.y1;
      const svg = w.kind === 'window'
        ? box(x0, y0, x1, y1, z, z + .3 * u, [A.wallT, A.wallL, A.wallR]) + box(x0, y0, x1, y1, z + .3 * u, z + (WALL_H - .08) * u, [A.glassT, A.glass, A.glass]) + box(x0, y0, x1, y1, z + (WALL_H - .08) * u, z + WALL_H * u, [A.frame, A.wallL, A.wallR])
        : box(x0, y0, x1, y1, z, z + WALL_H * u, [A.wallT, A.wallL, A.wallR]);
      items.push({ k: (w.x0 + w.x1 + w.y0 + w.y1) / 2 / u, svg: '<g data-part="wall">' + svg + '</g>' });
    });
    if (!plan.empty) fl.rooms.forEach((r) => furnitureFor(r, u, fl.level > 0).forEach((b) => {
      let svg;
      if (b.mat === 'rug') svg = flat(b.x0, b.y0, b.x1, b.y1, z + .01 * u, `fill="${A.rug}"`);
      else if (b.mat === 'void') svg = flat(b.x0, b.y0, b.x1, b.y1, z + .01 * u, `fill="${A.voidT}"`);
      else svg = box(b.x0, b.y0, b.x1, b.y1, z + b.h0, z + b.h1, b.mat === 'wood' && b.h1 > .8 * u ? [A.wood, A.wood2L, A.wood2R] : MAT[b.mat] || MAT.white);
      items.push({ k: b.mat === 'rug' || b.mat === 'void' ? -1e9 : (b.x0 + b.x1 + b.y0 + b.y1) / 2 / u, svg: '<g data-part="furn">' + svg + '</g>' });
    }));
    plan.furniture.filter((f) => f.floor === fl.level).forEach((f) => {
      let svg = '';
      if (f.stairs) for (let i = 0; i < f.steps; i++) { const y1 = f.y + f.d - i * f.d / f.steps; svg += box(f.x, y1 - f.d / f.steps, f.x + f.w, y1, z, z + (i + 1) * WALL_H * 1.6 * u / f.steps, MAT.step); }
      else svg = box(f.x, f.y, f.x + f.w, f.y + f.d, z, z + f.h, MAT.wood);
      items.push({ k: (2 * f.x + f.w + 2 * f.y + f.d) / 2 / u, svg: '<g data-part="furn">' + svg + '</g>' });
    });
    items.sort((a, b) => a.k - b.k).forEach((i) => { s += i.svg; });
    if (fi === plan.anchor && plan.kit) s += kitSvg; /* after the ground floor's walls on every side, so the batteries and their level always show */
    const next = plan.floors[fi + 1];
    if (next) [[o.x0, o.y1], [o.x1, o.y1], [o.x1, o.y0]].forEach(([x, y]) => { s += line([x, y, z + (WALL_H + .1) * u], [x, y, next.z - .35 * u], `stroke="${A.guide}" stroke-width="1.2" stroke-dasharray="2 5"`); });
  });

  // the roof, lifted off, with its panels
  let panels = null;
  if (plan.roof) {
    const o = top.outline, zt = top.z + WALL_H * u, zr = zt + ROOF_LIFT * u, rise = ROOF_RISE * u, ym = (o.y0 + o.y1) / 2, e = .2 * u;
    [[o.x0, o.y1], [o.x1, o.y1], [o.x1, o.y0]].forEach(([x, y]) => { s += line([x, y, zt + .1 * u], [x, y, zr - .2 * u], `stroke="${A.guide}" stroke-width="1.2" stroke-dasharray="2 5"`); });
    const edge = `stroke="${A.roofEdge}" stroke-width="1.2" stroke-linejoin="round" stroke-dasharray="5 4"`;
    const backS = [[o.x0 - e, o.y0 - e, zr], [o.x1 + e, o.y0 - e, zr], [o.x1 + e, ym, zr + rise], [o.x0 - e, ym, zr + rise]];
    const frontS = [[o.x0 - e, ym, zr + rise], [o.x1 + e, ym, zr + rise], [o.x1 + e, o.y1 + e, zr], [o.x0 - e, o.y1 + e, zr]];
    const cells = (S) => {
      const at = (a, b) => [0, 1, 2].map((i) => S[0][i] + (S[1][i] - S[0][i]) * a + (S[3][i] - S[0][i]) * b);
      const { columns: C, rows: R } = plan.grid, ids = [], start = pts.length; let out = '';
      for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
        const a0 = .12 + i * (.76 / C) + .006, a1 = .12 + (i + 1) * (.76 / C) - .006, b0 = .12 + j * (.76 / R) + .03, b1 = .12 + (j + 1) * (.76 / R) - .03, id = 'hsPv-' + ids.length;
        out += poly([at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)], `id="${id}" fill="${ENERGY.pvOff}" stroke="${A.pvLine}" stroke-width=".6"`); ids.push(id);
      }
      panels = { ids, hitId: 'hsPvHit' };
      hits += hit(pts.slice(start), 'hsPvHit', 'Solar');
      return out;
    };
    s += '<g data-part="roof">' + poly(backS, `fill="${A.roofFill}" ${edge}`);
    if (plan.panels === 'back') s += cells(backS);
    s += poly(frontS, `fill="${A.roofFill2}" ${edge}`);
    if (plan.panels === 'front') s += cells(frontS);
    s += poly([[o.x1 + e, o.y0 - e, zr], [o.x1 + e, o.y1 + e, zr], [o.x1 + e, ym, zr + rise]], `fill="${A.roofFill}" ${edge}`) + '</g>';
  }
  if (yard && (P0.front >= 1 * u || P0.back > 0)) s += tree(xR - .3 * u, yF - .5 * u, .75);
  return { svg: s + hits, pts, rooms, kit, panels };
}
