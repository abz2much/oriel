/* Checks the Home house drawing's pure parts: the plan from settings (src/house-geom.js) and the markup built from it
   (src/house-art.js). Usage: node dev/house-geom.mjs. Exits 1 on a failure. */
import { normalisePlan, wallPieces, furnitureFor, project, fitBox, floorGap, WALL_H, GAP, TYPES } from '../src/house-geom.js';
import { DEFAULT_CONFIG as DEFAULTS } from '../src/config.js';
import { houseSvg } from '../src/house-art.js';
import { HOUSE_ART, ENERGY } from '../src/theme/fixed.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)]);
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const clone = (o) => JSON.parse(JSON.stringify(o));
const CTX = { hasSolar: true, hasBatt: true, packs: 2 };

/* the test plan: hall, kitchen and living room downstairs, one bedroom upstairs */
const BASE = {
  floors: [
    { name: 'Ground', rooms: [
      { name: 'Hall', type: 'hall', rect: [0, 0, 4, 6] },
      { name: 'Kitchen', type: 'kitchen', rect: [4, 0, 6, 3] },
      { name: 'Living', type: 'living', rect: [4, 3, 6, 3] },
    ] },
    { name: 'First', rooms: [{ name: 'Bed', type: 'bedroom', rect: [0, 0, 10, 6] }] },
  ],
};
const P = (extra, ctx) => normalisePlan(Object.assign(clone(BASE), extra || {}), ctx || CTX);
const room = (plan, name) => plan.floors.flatMap((f) => f.rooms).find((r) => r.name === name);
const mid = (p) => [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];

// ---- defaults
check('config: new house defaults', DEFAULTS.home.house.view === 'front' && DEFAULTS.home.house.walls.left === 'wall' && DEFAULTS.home.house.walls.right === 'wall'
  && Array.isArray(DEFAULTS.home.house.openings) && DEFAULTS.home.house.plot.back_garden === 0 && DEFAULTS.home.house.plot.front_garden === 0
  && DEFAULTS.home.house.plot.driveway === 'none' && DEFAULTS.home.house.kit.side === 'back' && DEFAULTS.home.house.kit.at === null, DEFAULTS.home.house);
check('types: the 13 room types', TYPES.join(',') === 'kitchen,living,dining,bedroom,bathroom,toilet,hall,landing,stairs,utility,office,storage,other', TYPES);

// ---- no plan: the outline
{
  const p = normalisePlan({}, CTX);
  check('no plan: empty outline, two floors, 10 x 6', p.empty === true && p.floors.length === 2 && p.W === 10 && p.D === 6, { empty: p.empty, n: p.floors.length, W: p.W, D: p.D });
  const q = normalisePlan(undefined, CTX);
  check('no house object at all: outline, no throw', q.empty === true);
}

// ---- bad rooms are skipped, good ones kept (Review Focus 1)
{
  let p, err = null;
  try {
    p = normalisePlan({ floors: [{ rooms: [{ name: 'A', rect: [1, 2, 3] }, { name: 'B', rect: [0, 0, 0, 4] }, { name: 'C', rect: ['a', 0, 1, 1] }, { name: 'D', rect: [0, 0, -2, 3] }, { name: 'E' }, null, { name: 'Good', rect: [0, 0, 5, 4] }] }] }, CTX);
  } catch (e) { err = String(e); }
  check('bad rooms skipped, the good room kept, no throw', !err && p.floors.length === 1 && p.floors[0].rooms.length === 1 && p.floors[0].rooms[0].name === 'Good', err || p.floors[0].rooms.map((r) => r.name));
  check('bad floors (not objects, no rooms) skipped', normalisePlan({ floors: [null, 'x', { rooms: 'no' }, { rooms: [{ rect: [0, 0, 2, 2] }] }] }, CTX).floors.length === 1);
}

// ---- room types
{
  const p = normalisePlan({ floors: [{ rooms: [{ name: 'X', rect: [0, 0, 4, 4] }, { name: 'G', type: 'garage', rect: [4, 0, 4, 4] }] }] }, CTX);
  check('no type: other, no furniture', room(p, 'X').type === 'other' && furnitureFor(room(p, 'X'), p.unit).length === 0, room(p, 'X'));
  check('unknown type: other', room(p, 'G').type === 'other');
}

// ---- units: the same plan in feet gives the same picture, scaled (Review Focus 2)
{
  const m = P(), f = normalisePlan({ floors: clone(BASE.floors).map((fl) => ({ rooms: fl.rooms.map((r) => Object.assign(r, { rect: r.rect.map((v) => v * 3.28) })) })) }, CTX);
  check('feet: unit scales by 3.28', near(f.unit, m.unit * 3.28), [m.unit, f.unit]);
  const a = wallPieces(m.floors[0], m, 0), b = wallPieces(f.floors[0], f, 0);
  const same = a.length === b.length && a.every((w, i) => near(w.x0 * 3.28, b[i].x0, 1e-6) && near(w.y1 * 3.28, b[i].y1, 1e-6) && w.kind === b[i].kind);
  check('feet: every wall piece scaled by 3.28, same kinds', same, [a.length, b.length]);
}

// ---- inner doors
{
  const p = P(), w = wallPieces(p.floors[0], p, 0);
  // hall-kitchen shared wall: x = 4, y 0..3
  const hk = w.filter((q) => q.side === null && near(q.x0, 4) && near(q.x1, 4) && mid(q)[1] < 3);
  const hkDoors = hk.filter((q) => q.kind === 'door');
  check('hall-kitchen: a door, centred on the shared wall', hkDoors.length > 0 && hkDoors.every((q) => Math.abs(mid(q)[1] - 1.5) <= 0.45 * p.unit + 1e-9), hkDoors.map(mid));
  // kitchen-living shared wall: y = 3, x 4..10 (no hall, landing or stairs)
  const kl = w.filter((q) => q.side === null && near(q.y0, 3) && near(q.y1, 3));
  check('kitchen-living: no door', kl.length > 0 && kl.every((q) => q.kind === 'wall'), kl.map((q) => q.kind));
  const s = normalisePlan({ floors: [{ rooms: [{ name: 'S', type: 'stairs', rect: [0, 0, 2, 4] }, { name: 'L', type: 'landing', rect: [2, 0, 3, 4] }, { name: 'B', type: 'bedroom', rect: [5, 0, 5, 4] }] }] }, CTX);
  const sw = wallPieces(s.floors[0], s, 0).filter((q) => q.side === null && near(q.x0, 2));
  check('stairs-landing: the whole shared wall open', sw.length > 0 && sw.every((q) => q.kind === 'door'), sw.map((q) => q.kind));
}

// ---- windows, party walls and openings
{
  const p = P(), w = wallPieces(p.floors[0], p, 0);
  check('plain left wall: has windows', w.some((q) => q.side === 'left' && q.kind === 'window'));
  const pp = P({ walls: { left: 'party', right: 'wall' } }), wp = wallPieces(pp.floors[0], pp, 0);
  check('party left wall: no windows on it', wp.some((q) => q.side === 'left') && !wp.some((q) => q.side === 'left' && q.kind === 'window'));
  const po = P({ openings: [{ floor: 0, side: 'front', from: 5, to: 6, type: 'door' }] }), wo = wallPieces(po.floors[0], po, 0);
  const fr = wo.filter((q) => q.side === 'front' && mid(q)[0] > 5 && mid(q)[0] < 6);
  check('front door opening: those front pieces are doors', fr.length > 0 && fr.every((q) => q.kind === 'door'), fr.map((q) => q.kind));
  check('opening on another floor: not on this one', wallPieces(po.floors[1], po, 1).filter((q) => q.side === 'front' && q.kind === 'door').length === 0);
  check('pieces sorted back to front', w.every((q, i) => i === 0 || (mid(w[i - 1])[0] + mid(w[i - 1])[1]) <= (mid(q)[0] + mid(q)[1]) + 1e-9));
  check('pieces no longer than half a unit', w.every((q) => Math.hypot(q.x1 - q.x0, q.y1 - q.y0) <= 0.5 * p.unit + 1e-9));
}

// ---- view from the back, and mirror
{
  const p = P({ view: 'back', walls: { left: 'party', right: 'wall' }, openings: [{ floor: 0, side: 'front', from: 5, to: 6, type: 'door' }] });
  check('view back: the kitchen turns to x 0', near(room(p, 'Kitchen').x, 0) && near(room(p, 'Kitchen').y, 3), room(p, 'Kitchen'));
  check('view back: left and right walls swap', p.walls.left === 'wall' && p.walls.right === 'party', p.walls);
  check('view back: a front opening becomes back, re-measured', p.openings[0].side === 'back' && near(p.openings[0].from, 4) && near(p.openings[0].to, 5), p.openings[0]);
  const m = P({ mirror: true });
  check('mirror: the kitchen at x 0', near(room(m, 'Kitchen').x, 0) && near(room(m, 'Kitchen').y, 0));
}

// ---- floors (Review Focus 3)
{
  const one = normalisePlan({ floors: [BASE.floors[0]] }, CTX);
  check('one floor only', one.floors.length === 1 && one.floors[0].z === 0);
  const small = normalisePlan({ floors: [BASE.floors[0], { rooms: [{ name: 'B', type: 'bedroom', rect: [0, 0, 6, 6] }] }] }, CTX);
  check('smaller first floor: its outline follows its rooms', near(small.floors[1].outline.x1, 6) && near(small.floors[0].outline.x1, 10), small.floors.map((f) => f.outline));
  check('first floor raised by GAP units', small.floors[1].z > 0 && near(small.floors[1].z / small.unit, 10.2));
}

// ---- kit (Review Focus 4)
{
  check('kit: past the end clamps onto the wall', near(P({ kit: { side: 'back', at: 99 } }).kit.at, 10 - 2.45), P({ kit: { side: 'back', at: 99 } }).kit);
  check('kit: negative clamps to 0', near(P({ kit: { side: 'back', at: -3 } }).kit.at, 0));
  check('kit: invalid side is back', P({ kit: { side: 'roof' } }).kit.side === 'back');
  check('kit: no position is the middle', near(P({ kit: { side: 'back', at: null } }).kit.at, (10 - 2.45) / 2));
  const C3 = { hasSolar: true, hasBatt: true, packs: 3 };
  check('kit: inverter and 3 packs (3.15 long) clamps so it ends on the wall', near(P({ kit: { side: 'back', at: 99 } }, C3).kit.at, 10 - 3.15), P({ kit: { side: 'back', at: 99 } }, C3).kit);
  check('kit: on the 6-unit left wall it ends on the wall', near(P({ kit: { side: 'left', at: 99 } }, C3).kit.at, 6 - 3.15), P({ kit: { side: 'left', at: 99 } }, C3).kit);
  check('kit: mirror flips its real length (at 1 becomes 10 - 1 - 3.15)', near(P({ mirror: true, kit: { side: 'back', at: 1 } }, C3).kit.at, 5.85), P({ mirror: true, kit: { side: 'back', at: 1 } }, C3).kit);
  check('kit: battery only, one pack, is 0.55 long', near(P({ kit: { side: 'back', at: 99 } }, { hasSolar: false, hasBatt: true, packs: 1 }).kit.at, 10 - 0.55));

  check('kit: auto with no solar or battery is hidden', P({ energy_kit: 'auto' }, { hasSolar: false, hasBatt: false, packs: 0 }).kit === null);
  check('kit: energy_kit false hides it', P({ energy_kit: false }).kit === null);
  check('kit: packs clamped 1..3', P({}, { hasSolar: true, hasBatt: true, packs: 7 }).kit.packs === 3 && P({}, { hasSolar: true, hasBatt: true, packs: 0 }).kit.packs === 1);
  check('kit: inverter with solar', P().kit.inverter === true && P({}, { hasSolar: false, hasBatt: true, packs: 1 }).kit.inverter === false);
}

// ---- panels
{
  check('panels: auto with solar is back', P({ solar_panels: 'auto' }).panels === 'back');
  check('panels: auto without solar is none', P({ solar_panels: 'auto' }, { hasSolar: false, hasBatt: false, packs: 0 }).panels === null);
  check('panels: true is back (older configs)', P({ solar_panels: true }).panels === 'back');
  check('panels: front', P({ solar_panels: 'front' }).panels === 'front');
  check('panels: "none" or "false" from the editor dropdown draws no panels', P({ solar_panels: 'none' }).panels === null && P({ solar_panels: 'false' }).panels === null);
  check('panels: false, or no roof, is none', P({ solar_panels: false }).panels === null && P({ roof: false }).panels === null);
}

// ---- plot
{
  const p = P({ plot: { back_garden: 5, front_garden: 1.8, driveway: 'left' } });
  check('plot: gardens and driveway kept', p.plot.back === 5 && p.plot.front === 1.8 && p.plot.driveway === 'left', p.plot);
  check('plot: bad values are none', (() => { const q = P({ plot: { back_garden: -2, front_garden: 'x', driveway: 'up' } }); return q.plot.back === 0 && q.plot.front === 0 && q.plot.driveway === 'none'; })());
  const b = P({ view: 'back', plot: { back_garden: 5, front_garden: 1.8, driveway: 'left' } });
  check('view back: gardens and driveway turn with the house', b.plot.back === 1.8 && b.plot.front === 5 && b.plot.driveway === 'right', b.plot);
}

// ---- furniture by type
{
  const kinds = TYPES.filter((t) => t !== 'other');
  const bad = [];
  kinds.forEach((t) => {
    const r = { name: t, type: t, x: 2, y: 1, w: 4, d: 4 }, f = furnitureFor(r, 1);
    if (!f.length) bad.push(t + ': none');
    f.forEach((b) => { if (b.x0 < r.x - 1e-9 || b.x1 > r.x + r.w + 1e-9 || b.y0 < r.y - 1e-9 || b.y1 > r.y + r.d + 1e-9 || !(b.h1 >= b.h0)) bad.push(t + ': outside ' + JSON.stringify(b)); });
  });
  check('every room type has furniture, all inside the room', bad.length === 0, bad);
  const small = furnitureFor({ type: 'bedroom', x: 0, y: 0, w: 1.5, d: 1.5 }, 1).length, big = furnitureFor({ type: 'bedroom', x: 0, y: 0, w: 4, d: 4 }, 1).length;
  check('a small bedroom gets fewer pieces than a big one', small < big, [small, big]);
  check('upstairs stairs are a stairwell, not steps', furnitureFor({ type: 'stairs', x: 0, y: 0, w: 1, d: 4 }, 1, true).some((b) => b.mat === 'void') && !furnitureFor({ type: 'stairs', x: 0, y: 0, w: 1, d: 4 }, 1, false).some((b) => b.mat === 'void'));
}

// ---- older furniture boxes
{
  const p = P({ furniture: [{ rect: [1, 1, 2, 2], floor: 0, height: 52 }, { type: 'stairs', rect: [0, 0, 1, 3], steps: 5, floor: 0 }, { rect: 'bad' }] });
  check('older furniture: kept, height converted, bad ones skipped', p.furniture.length === 2 && near(p.furniture[0].h, WALL_H * p.unit) && p.furniture[1].stairs === true && p.furniture[1].steps === 5, p.furniture);
}

// ---- projection and fit
{
  const a = project(1, 0, 0), b = project(0, 1, 0), c = project(0, 0, 1);
  check('project: iso axes', near(a[0], 0.866) && near(a[1], 0.5) && near(b[0], -0.866) && near(b[1], 0.5) && near(c[0], 0) && near(c[1], -1), [a, b, c]);
  const pts = [[0, 0], [100, 0], [100, 50], [0, 50]], box = { x: -300, y: -280, w: 760, h: 800 }, f = fitBox(pts, box);
  const m = pts.map(([x, y]) => [x * f.k + f.dx, y * f.k + f.dy]);
  check('fitBox: inside the box, proportions kept', m.every(([x, y]) => x >= box.x - 1e-6 && x <= box.x + box.w + 1e-6 && y >= box.y - 1e-6 && y <= box.y + box.h + 1e-6) && near((m[1][0] - m[0][0]) / (m[2][1] - m[1][1]), 2), m);
}


// ---- the drawing markup (src/house-art.js)
{
  const BOX = { x: -300, y: -280, w: 760, h: 800 };
  const ctx = { hasSolar: true, hasBatt: true, packs: 2, grid: { columns: 5, rows: 3 } };
  const p = P({ plot: { back_garden: 5, front_garden: 1.8, driveway: 'left' }, solar_panels: 'back' }, ctx), a = houseSvg(p, BOX);
  const allowed = new Set([...Object.values(HOUSE_ART), ...Object.values(ENERGY), 'none', 'transparent']);
  const cols = [...a.svg.matchAll(/(?:fill|stroke|stop-color)="([^"]*)"/g)].map((m) => m[1]).filter((v) => !/^url\(#/.test(v) && !allowed.has(v));
  check('art: every colour comes from HOUSE_ART (or ENERGY for live parts)', cols.length === 0, [...new Set(cols)].slice(0, 8));
  check('art: no @token left unfilled', !/@[a-zA-Z]/.test(a.svg));
  const ids = ['hsGlow-0-0', 'hsGlow-0-1', 'hsGlow-0-2', 'hsGlow-1-0', 'hsPv-0', 'hsPv-14', 'hsBar-0', 'hsBar-1', 'hsLed', 'hsBatHit', 'hsPvHit'];
  const miss = ids.filter((id) => !a.svg.includes('id="' + id + '"'));
  check('art: live ids present (glows, 15 panels, 2 battery bars, light, tap areas)', miss.length === 0 && !a.svg.includes('id="hsPv-15"') && !a.svg.includes('id="hsBar-2"'), miss);
  check('art: glows start off', [...a.svg.matchAll(/id="hsGlow-[^"]+"[^>]*opacity="([^"]+)"/g)].every((m) => m[1] === '0'));
  check('art: rooms listed with a label point and glow id', a.rooms.length === 4 && a.rooms.every((r) => Number.isFinite(r.cx) && Number.isFinite(r.cy) && /^hsGlow-/.test(r.glowId)), a.rooms);
  check('art: kit listed with two cabinets', a.kit && a.kit.cabinets.length === 2 && a.kit.cabinets.every((c) => c.barId && c.base.length === 2 && c.hpx > 0), a.kit);
  const pts = (part) => { const m = a.svg.match(new RegExp('data-part="' + part + '"[^>]*>\\s*<polygon points="([^"]+)"')); return m ? m[1].split(' ').map((q) => q.split(',').map(Number)) : null; };
  const mean = (ps) => ps.reduce((s, q) => s + q[0], 0) / ps.length;
  const dr = pts('drive'), sl = pts('slab');
  check('art: driveway on the left of the house', dr && sl && mean(dr) < mean(sl), [dr && mean(dr), sl && mean(sl)]);
  const r = houseSvg(P({ plot: { driveway: 'right' } }, ctx), BOX), dr2 = (r.svg.match(/data-part="drive"[^>]*>\s*<polygon points="([^"]+)"/) || [])[1];
  const sl2 = (r.svg.match(/data-part="slab"[^>]*>\s*<polygon points="([^"]+)"/) || [])[1];
  check('art: driveway on the right of the house', dr2 && sl2 && mean(dr2.split(' ').map((q) => q.split(',').map(Number))) > mean(sl2.split(' ').map((q) => q.split(',').map(Number))));
  check('art: no driveway when none', !houseSvg(P({}, ctx), BOX).svg.includes('data-part="drive"'));
  const b = a.bounds;
  check('art: drawing bounds inside the box', b.x >= BOX.x - 0.5 && b.y >= BOX.y - 0.5 && b.x + b.w <= BOX.x + BOX.w + 0.5 && b.y + b.h <= BOX.y + BOX.h + 0.5, b);
  const e = houseSvg(normalisePlan({}, ctx), BOX);
  check('art: empty plan has no furniture and no glows', !e.svg.includes('data-part="furn"') && !e.svg.includes('hsGlow') && e.rooms.length === 0);
  const nr = houseSvg(P({ roof: false }, ctx), BOX);
  check('art: no roof, no panels', !nr.svg.includes('hsPv-') && !nr.svg.includes('data-part="roof"') && nr.panels === null);
  check('art: walls and furniture drawn', a.svg.includes('data-part="wall"') && a.svg.includes('data-part="furn"') && a.svg.includes('data-part="plot"') && a.svg.includes('data-part="kit"') && a.svg.includes('data-part="roof"'));
}


// ---- review minors: measuring, windows, a missing ground floor, room colours
{
  const shift = (h, dx) => { const c = clone(h); c.floors.forEach((f) => f.rooms.forEach((r) => { r.rect[0] += dx; })); return c; };
  const S = (extra, ctx) => normalisePlan(Object.assign(shift(BASE, 20), extra || {}), ctx || CTX);
  check('kit: at is a plan position along the wall, like openings (plan starting at x 20)', near(S({ kit: { side: 'back', at: 23 } }).kit.at, 23), S({ kit: { side: 'back', at: 23 } }).kit);
  check('kit: the middle of a plan starting at x 20', near(S({ kit: { side: 'back' } }).kit.at, 20 + (10 - 2.45) / 2), S({ kit: { side: 'back' } }).kit);
  check('kit: mirror keeps the same spot from the other end', near(S({ mirror: true, kit: { side: 'back', at: 21 } }).kit.at, 20 + 30 - 21 - 2.45 - 0, 1e-6) || near(S({ mirror: true, kit: { side: 'back', at: 21 } }).kit.at, 26.55), S({ mirror: true, kit: { side: 'back', at: 21 } }).kit);
  const big = { floors: [{ rooms: [{ name: 'K', type: 'kitchen', rect: [0, 0, 6, 6] }] }, { rooms: [{ name: 'B', type: 'bedroom', rect: [0, 0, 10, 6] }] }] };
  check('kit: stays on the ground floor\'s wall when the upper floor is bigger', near(normalisePlan(Object.assign(clone(big), { kit: { side: 'back', at: 99 } }), CTX).kit.at, 6 - 2.45), normalisePlan(Object.assign(clone(big), { kit: { side: 'back', at: 99 } }), CTX).kit);
  const kinds = (plan, side) => wallPieces(plan.floors[0], plan, plan.floors[0].level).filter((q) => q.side === side).sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0).map((q) => q.kind).join(',');
  check('windows: the same pattern when the plan starts at x 20', kinds(P(), 'front') === kinds(S(), 'front'), [kinds(P(), 'front'), kinds(S(), 'front')]);
  check('windows: the pattern mirrors with the plan', kinds(P({ mirror: true }), 'front') === kinds(P(), 'front').split(',').reverse().join(','), [kinds(P(), 'front'), kinds(P({ mirror: true }), 'front')]);
  const noGround = normalisePlan({ floors: [{ rooms: [{ name: 'X', rect: 'bad' }] }, { rooms: [{ name: 'Bed', type: 'bedroom', rect: [0, 0, 10, 6] }] }], openings: [{ floor: 1, side: 'front', from: 2, to: 4, type: 'door' }] }, CTX);
  check('no valid ground room: the first floor stays the first floor (level 1, raised)', noGround.floors.length === 1 && noGround.floors[0].level === 1 && noGround.floors[0].z > 0, noGround.floors.map((f) => [f.level, f.z]));
  check('no valid ground room: first-floor openings still apply', wallPieces(noGround.floors[0], noGround, noGround.floors[0].level).some((q) => q.kind === 'door' && q.side === 'front'));
  const col = (c) => houseSvg(normalisePlan({ floors: [{ rooms: [{ name: 'K', type: 'kitchen', rect: [0, 0, 10, 6], colour: c }] }] }, CTX), { x: -300, y: -280, w: 760, h: 800 }).svg;
  check('room colour: a real colour is used', col('#a1b2c3').includes('fill="#a1b2c3"') && col('rgb(10, 20, 30)').includes('fill="rgb(10, 20, 30)"'));
  check('room colour: anything else is ignored, nothing added to the markup', !col('red" onload="x').includes('onload') && !col('url(javascript:x)').includes('javascript'));
}

// ---- more floors and a basement (issue #49): levels from list order and below_ground, show_basement, spacing, the ground anchor
{
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const F = (n) => ({ name: 'Floor ' + n, rooms: [{ name: 'Room ' + n, type: 'other', rect: [0, 0, 10, 6] }] });
  check('floorGap: 10.2 at two, 4.6 at five, linear between', floorGap(1) === GAP && floorGap(2) === GAP && Math.abs(floorGap(3) - 8.3333) < 1e-3 && Math.abs(floorGap(4) - 6.4667) < 1e-3 && floorGap(5) === 4.6 && floorGap(9) === 4.6);
  const five = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2), F(3), F(4)] }, CTX);
  check('basement plus four: levels -1..3', eq(five.floors.map((f) => f.level), [-1, 0, 1, 2, 3]), five.floors.map((f) => f.level));
  check('five levels: z uses floorGap(5)', Math.abs(five.floors[0].z + 4.6 * five.unit) < 1e-6 && Math.abs(five.floors[4].z - 3 * 4.6 * five.unit) < 1e-6, five.floors.map((f) => f.z));
  check('anchor is the ground floor', five.anchor === 1, five.anchor);
  check('no basement: five floors are levels 0..4', eq(normalisePlan({ floors: [F(0), F(1), F(2), F(3), F(4)] }, CTX).floors.map((f) => f.level), [0, 1, 2, 3, 4]));
  check('past five floors ignored', normalisePlan({ floors: [F(0), F(1), F(2), F(3), F(4), F(5), F(6)] }, CTX).floors.length === 5);
  check('below_ground only on the first floor', eq(normalisePlan({ floors: [F(0), { ...F(1), below_ground: true }] }, CTX).floors.map((f) => f.level), [0, 1]));
  check('below_ground must be true', eq(normalisePlan({ floors: [{ ...F(0), below_ground: 'yes' }, F(1)] }, CTX).floors.map((f) => f.level), [0, 1]));
  const lone = normalisePlan({ floors: [{ ...F(0), below_ground: true }, { rooms: [] }] }, CTX);
  check('lone below-ground floor is the ground', lone.floors.length === 1 && lone.floors[0].level === 0 && lone.floors[0].z === 0 && lone.anchor === 0, lone.floors.map((f) => [f.level, f.z]));
  const hidden = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2)], show_basement: false }, CTX);
  check('show_basement false: basement left out, others keep their levels', eq(hidden.floors.map((f) => f.level), [0, 1]) && hidden.anchor === 0, hidden.floors.map((f) => f.level));
  check('show_basement false: two floors left space like today', Math.abs(hidden.floors[1].z - GAP * hidden.unit) < 1e-6);
  const lv = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2), F(3)], openings: [{ floor: -1, side: 'front', from: 1, to: 2 }, { floor: 2, side: 'back', from: 1, to: 2, type: 'window' }, { floor: 'x', side: 'left', from: 1, to: 2 }] }, CTX);
  check('openings keep their level; non-number counts as ground', eq(lv.openings.map((o) => o.floor), [-1, 2, 0]), lv.openings.map((o) => o.floor));
  check('furniture keeps its level', normalisePlan({ floors: [F(0), F(1), F(2)], furniture: [{ floor: 2, rect: [0, 0, 1, 1] }] }, CTX).furniture[0].floor === 2);
  const wide = normalisePlan({ floors: [{ name: 'B', below_ground: true, rooms: [{ rect: [-5, 0, 20, 6] }] }, F(1)], kit: { side: 'back', at: -4 } }, CTX);
  check('kit clamps to the ground floor with a basement', wide.kit && wide.kit.at >= wide.floors[wide.anchor].outline.x0 - 1e-9, wide.kit && [wide.kit.at, wide.floors[wide.anchor].outline.x0]);
  check('show_basement defaults to true', DEFAULTS.home.house.show_basement === true);
  // the drawing: no garden with a basement, the kit on the ground floor, basement labels on their floor, stairs by level
  const BOX = { x: -300, y: -280, w: 760, h: 800 }, cx5 = { hasSolar: true, hasBatt: true, packs: 1 };
  const P5 = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2), F(3), F(4)], plot: { back_garden: 3, front_garden: 2, driveway: 'left' } }, cx5);
  const s5 = houseSvg(P5, BOX).svg;
  const slabAt = (svg, n) => { let i = -1; for (let k = 0; k < n; k++) i = svg.indexOf('data-part="slab"', i + 1); return i; };
  const kitBetween = (svg, a, b) => { const k = svg.indexOf('data-part="kit"'); return k > slabAt(svg, a) && k < slabAt(svg, b); };
  const stairs = { name: 'Stairs', rooms: [{ name: 'Stairs', type: 'stairs', rect: [0, 0, 10, 6] }] };
  const stairsKinds = (level) => {
    const floors = level < 0 ? [{ ...stairs, below_ground: true }, F(1)] : [...Array(level).keys()].map(F).concat([stairs]).concat(level === 0 ? [F(1)] : []);
    return houseSvg(normalisePlan({ floors }, cx5), BOX).svg.includes(`fill="${HOUSE_ART.voidT}"`) ? 'stairwell' : 'steps';
  };
  const a5 = houseSvg(P5, BOX), PH = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2)], show_basement: false, plot: { back_garden: 3, front_garden: 2, driveway: 'left' } }, cx5);
  const noYard = (svg) => !svg.includes('data-part="plot"') && !svg.includes('data-part="drive"') && !svg.includes(`fill="${HOUSE_ART.trunk}"`);
  check('art: a basement leaves out the garden, driveway and trees', noYard(a5.svg));
  check('art: a hidden basement keeps the garden', !noYard(houseSvg(PH, BOX).svg));
  const topFace = (svg, n) => { const at = slabAt(svg, n), g = svg.slice(at, svg.indexOf('</g>', at)); const ps = [...g.matchAll(/points="([^"]+)"/g)].pop()[1].split(' ').map((q) => q.split(',').map(Number)); return ps; };
  const inside = (x, y, ps) => { let c = false; for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) { const [xi, yi] = ps[i], [xj, yj] = ps[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const bl = a5.rooms.find((r) => r.floor === 0), gl = a5.rooms.find((r) => r.floor === 1);
  check('art: a basement label point sits on the basement floor', inside(bl.lx, bl.ly, topFace(a5.svg, 1)), [bl.lx, bl.ly]);
  check('art: ground floor labels are still raised above the back wall', !inside(gl.lx, gl.ly, topFace(a5.svg, 2)), [gl.ly]);
  check('art: five slabs', (s5.match(/data-part="slab"/g) || []).length === 5);
  check('art: the kit follows the ground floor, not the basement', kitBetween(s5, 2, 3));
  check('art: basement stairs are steps, upper-floor stairs a stairwell', stairsKinds(-1) === 'steps' && stairsKinds(0) === 'steps' && stairsKinds(2) === 'stairwell', [stairsKinds(-1), stairsKinds(0), stairsKinds(2)]);

}

// ---- the old glass house's theme colours are gone (nothing draws with them any more)
{
  const fs = await import('node:fs');
  const OLD = ['room', 'house-wall', 'room-2', 'room-3', 'room-4', 'room-5', 'room-6', 'slab', 'house-side', 'floor-side', 'house-line', 'house-pole', 'house-shadow', 'accent-glow', 'kit-top', 'kit-top-2', 'kit-top-3', 'kit-left', 'kit-left-2', 'kit-left-3', 'kit-side', 'kit-right', 'kit-shade', 'tag'];
  const theme = fs.readFileSync('src/theme/tokens.js', 'utf8') + fs.readFileSync('src/theme/themes.js', 'utf8');
  const left = OLD.filter((n) => new RegExp(`(^|[\\s{,])'?${n}'?\\s*:`, 'm').test(theme));
  check('themes: the old glass-house colours are removed', left.length === 0, left);
}

for (const [s, n, x] of results) console.log(`${s}  ${n}${s === 'FAIL' && x ? '  ' + x : ''}`);
if (results.some((r) => r[0] === 'FAIL')) process.exit(1);
