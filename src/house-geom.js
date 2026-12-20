/* The Home house drawing's pure geometry: the plan from home.house settings, its walls with doors and windows,
   furniture by room type, the iso projection and fitting into a box. No DOM, no Home Assistant.
   Plan units are whatever the user typed (metres, feet, grid squares): every size here is in `unit`s,
   a tenth of the plan's larger side, so any unit draws the same picture. */

export const TYPES = ['kitchen', 'living', 'dining', 'bedroom', 'bathroom', 'toilet', 'hall', 'landing', 'stairs', 'utility', 'office', 'storage', 'other'];
export const WALL_H = 0.95;   /* cut-away wall height */
export const GAP = 10.2;      /* how far the first floor is lifted off the ground floor */
export const ROOF_LIFT = 2.8; /* how far the roof floats above the top floor's walls */
export const ROOF_RISE = 2.6; /* eaves to ridge */
const SIDES = ['back', 'front', 'left', 'right'];
const CIRC = ['hall', 'landing', 'stairs'];
const EPS = 1e-9;

const num = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
const fin = (v) => Number.isFinite(num(v));
const rectOk = (r) => Array.isArray(r) && r.length === 4 && r.every(fin) && num(r[2]) > 0 && num(r[3]) > 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* a room colour must look like a colour: it goes into the drawing's markup */
const colourOk = (v) => typeof v === 'string' && /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\(\s*[\d.,%\s/]+\)|[a-z]{3,20})$/i.test(v.trim());
const lvl = (v) => (fin(v) ? clamp(Math.round(num(v)), -1, 4) : 0); /* an opening's or furniture box's floor: -1 basement .. 4 */
const flipSide = (s, fx, fy) => (fx && s === 'left' ? 'right' : fx && s === 'right' ? 'left' : fy && s === 'front' ? 'back' : fy && s === 'back' ? 'front' : s);

/* how far each floor is lifted off the one below, by how many levels the drawing spans: today's GAP up to two,
   4.6 at five (the approved closer-floors layout), evenly between */
export function floorGap(span) { return span <= 2 ? GAP : span >= 5 ? 4.6 : GAP + (4.6 - GAP) * (span - 2) / 3; }

/* home.house -> the plan the drawing uses. ctx: { hasSolar, hasBatt, packs } from the energy settings. */
export function normalisePlan(house, ctx) {
  const h = house && typeof house === 'object' ? house : {}, c = ctx || {};
  const roomOf = (r) => ({
    name: String(r.name == null ? '' : r.name), type: TYPES.includes(r.type) ? r.type : 'other',
    x: num(r.rect[0]), y: num(r.rect[1]), w: num(r.rect[2]), d: num(r.rect[3]),
    temperature: r.temperature, presence: r.presence, pill: r.pill, pill_offset: r.pill_offset, colour: colourOk(r.colour) ? r.colour.trim() : undefined,
  });
  /* up to five floors, bottom first; each keeps its level (0 ground, 1 first...) even when another has no valid room yet.
     below_ground on the first floor makes it the basement (level -1), unless it is the only floor with rooms;
     show_basement: false leaves the basement out as if it were not in the plan */
  const entries = (Array.isArray(h.floors) ? h.floors : []).filter((f) => f && typeof f === 'object' && Array.isArray(f.rooms)).slice(0, 5);
  const lists = entries.map((f) => f.rooms.filter((r) => r && typeof r === 'object' && rectOk(r.rect)).map(roomOf));
  const below = entries.length > 0 && entries[0].below_ground === true && lists.slice(1).some((rs) => rs.length) ? 1 : 0;
  const kept = lists.map((rs, i) => ({ rs, lv: i - below })).filter((x) => x.rs.length && !(x.lv < 0 && h.show_basement === false));
  let floors = kept.map((x) => x.rs), levels = kept.map((x) => x.lv);
  const empty = !floors.length;
  if (empty) { floors = [0, 1].map(() => [{ name: '', type: 'other', x: 0, y: 0, w: 10, d: 6 }]); levels = [0, 1]; }
  const all = floors.flat();
  const X0 = Math.min(...all.map((r) => r.x)), Y0 = Math.min(...all.map((r) => r.y));
  const W = Math.max(...all.map((r) => r.x + r.w)), D = Math.max(...all.map((r) => r.y + r.d));
  const unit = Math.max(W - X0, D - Y0) / 10;
  /* the ground floor anchors the garden and kit: level 0, else the lowest floor above ground, else the lowest floor */
  const g = levels.indexOf(0), up = levels.findIndex((lv) => lv > 0), anchor = g >= 0 ? g : up >= 0 ? up : 0;
  const gap = floorGap(Math.max(...levels) - Math.min(...levels) + 1);
  const gf = floors[anchor], g0 = { x0: Math.min(...gf.map((r) => r.x)), x1: Math.max(...gf.map((r) => r.x + r.w)), y0: Math.min(...gf.map((r) => r.y)), y1: Math.max(...gf.map((r) => r.y + r.d)) }; /* the anchor floor, before any flip */
  const back = h.view === 'back', fx = !!h.mirror !== back, fy = back; /* mirror flips left-right; the back view turns the house round */
  const tx = (x, w) => (fx ? X0 + W - x - w : x), ty = (y, d) => (fy ? Y0 + D - y - d : y);
  floors.forEach((rs) => rs.forEach((r) => { r.x = tx(r.x, r.w); r.y = ty(r.y, r.d); }));
  // outside walls
  const wv = (v) => (v === 'party' ? 'party' : 'wall'), hw = h.walls || {};
  let walls = { left: wv(hw.left), right: wv(hw.right) };
  if (fx) walls = { left: walls.right, right: walls.left };
  // openings on outside walls
  const openings = (Array.isArray(h.openings) ? h.openings : []).filter((o) => o && SIDES.includes(o.side) && fin(o.from) && fin(o.to) && num(o.to) > num(o.from)).map((o) => {
    let from = num(o.from), to = num(o.to); const along = o.side === 'front' || o.side === 'back' ? 'x' : 'y';
    if (along === 'x' && fx) [from, to] = [X0 + W - to, X0 + W - from];
    if (along === 'y' && fy) [from, to] = [Y0 + D - to, Y0 + D - from];
    return { floor: lvl(o.floor), side: flipSide(o.side, fx, fy), from, to, type: o.type === 'window' ? 'window' : 'door' };
  });
  // roof panels
  let panels = null;
  if (h.roof !== false && ![false, 'false', 'none'].includes(h.solar_panels)) {
    const sp = h.solar_panels;
    panels = sp === 'front' || sp === 'back' ? sp : sp === true ? 'back' : c.hasSolar ? 'back' : null;
    if (panels) panels = flipSide(panels, false, fy);
  }
  // inverter and batteries
  let kit = null;
  if (h.energy_kit !== false && (h.energy_kit === true || c.hasSolar || c.hasBatt)) {
    const inverter = !!c.hasSolar, batt = !!c.hasBatt, packs = clamp(Math.round(num(c.packs)) || 1, 1, 3);
    /* the kit's length along the wall, as house-art.js draws it: inverter 0.9, packs from 1.2 (0 without one), 0.7 apart, 0.55 wide */
    const kw = unit * (batt ? (inverter ? 1.2 : 0) + (packs - 1) * 0.7 + 0.55 : inverter ? 0.9 : 0);
    const k = h.kit || {}, side0 = SIDES.includes(k.side) ? k.side : 'back';
    /* at: where the kit starts, in plan units along that wall (x for front and back, y for left and right), like openings; kept on the lowest floor's wall */
    const alongX = side0 === 'front' || side0 === 'back', lo = alongX ? g0.x0 : g0.y0, hi = alongX ? g0.x1 : g0.y1;
    let at = fin(k.at) ? num(k.at) : lo + (hi - lo - kw) / 2;
    at = clamp(at, lo, Math.max(lo, hi - kw));
    if (alongX && fx) at = X0 + W - at - kw;
    if (!alongX && fy) at = Y0 + D - at - kw;
    kit = { side: flipSide(side0, fx, fy), at, inverter, batt, packs };
  }
  // garden and driveway
  const p = h.plot || {}, depth = (v) => (fin(v) && num(v) > 0 ? num(v) : 0);
  let plot = { back: depth(p.back_garden), front: depth(p.front_garden), driveway: ['left', 'right'].includes(p.driveway) ? p.driveway : 'none' };
  if (fx && plot.driveway !== 'none') plot.driveway = plot.driveway === 'left' ? 'right' : 'left';
  if (fy) plot = { back: plot.front, front: plot.back, driveway: plot.driveway };
  // older furniture boxes and stairs (their height was in drawing pixels, 52 = a wall)
  const furniture = empty ? [] : (Array.isArray(h.furniture) ? h.furniture : []).filter((f) => f && rectOk(f.rect)).map((f) => {
    const w = num(f.rect[2]), d = num(f.rect[3]);
    return { floor: lvl(f.floor), x: tx(num(f.rect[0]), w), y: ty(num(f.rect[1]), d), w, d, stairs: f.type === 'stairs',
      steps: Math.max(1, Math.round(num(f.steps)) || 7), h: (fin(f.height) ? num(f.height) : 10) / 52 * WALL_H * unit };
  });
  return {
    W, D, X0, Y0, unit, empty, anchor, walls, openings, panels, kit, plot, furniture, roof: h.roof !== false,
    grid: { columns: clamp(Math.round(num(c.grid && c.grid.columns)) || 5, 1, 12), rows: clamp(Math.round(num(c.grid && c.grid.rows)) || 3, 1, 6) },
    flip: { x: fx, y: fy },
    floors: floors.map((rooms, i) => ({ level: levels[i], z: levels[i] * gap * unit, rooms, outline: { x0: Math.min(...rooms.map((r) => r.x)), y0: Math.min(...rooms.map((r) => r.y)), x1: Math.max(...rooms.map((r) => r.x + r.w)), y1: Math.max(...rooms.map((r) => r.y + r.d)) } })),
  };
}

/* The walls of one floor in short pieces, back to front, each a plain wall, a window or a door (a gap).
   Inner walls get a door when one side is a hall, landing or stairs; stairs open fully onto a hall or landing.
   Outside walls get windows, except a party wall; openings from the settings override. */
export function wallPieces(floor, plan, floorIndex) {
  const rooms = floor.rooms, u = plan.unit, key = (v) => v.toFixed(6);
  const XS = [...new Set(rooms.flatMap((r) => [r.x, r.x + r.w]))], YS = [...new Set(rooms.flatMap((r) => [r.y, r.y + r.d]))];
  const atoms = new Map();
  rooms.forEach((r, ri) => {
    [['h', r.y, r.x, r.x + r.w, 'back'], ['h', r.y + r.d, r.x, r.x + r.w, 'front'], ['v', r.x, r.y, r.y + r.d, 'left'], ['v', r.x + r.w, r.y, r.y + r.d, 'right']].forEach(([o, c, a, b, side]) => {
      const pts = [a, ...(o === 'h' ? XS : YS).filter((v) => v > a + EPS && v < b - EPS).sort((m, n) => m - n), b];
      for (let i = 0; i < pts.length - 1; i++) {
        const k = o + '|' + key(c) + '|' + key(pts[i]) + '|' + key(pts[i + 1]);
        if (!atoms.has(k)) atoms.set(k, { o, c, a: pts[i], b: pts[i + 1], own: [] });
        atoms.get(k).own.push({ ri, side });
      }
    });
  });
  // each shared run (same two rooms, same line): its ends, for centring the door
  const runKey = (t) => t.o + '|' + key(t.c) + '|' + t.own.slice(0, 2).map((x) => x.ri).sort((m, n) => m - n).join(',');
  const runs = new Map();
  atoms.forEach((t) => { if (t.own.length < 2) return; const k = runKey(t), r = runs.get(k) || { lo: Infinity, hi: -Infinity }; r.lo = Math.min(r.lo, t.a); r.hi = Math.max(r.hi, t.b); runs.set(k, r); });
  const out = [];
  atoms.forEach((t) => {
    const n = Math.max(1, Math.ceil((t.b - t.a) / (0.5 * u) - 1e-6));
    for (let i = 0; i < n; i++) {
      const p0 = t.a + (t.b - t.a) * i / n, p1 = t.a + (t.b - t.a) * (i + 1) / n, m = (p0 + p1) / 2;
      let kind = 'wall', side = null;
      if (t.own.length > 1) {
        const ta = rooms[t.own[0].ri].type, tb = rooms[t.own[1].ri].type, run = runs.get(runKey(t)), centre = (run.lo + run.hi) / 2;
        const open = (ta === 'stairs' && (tb === 'hall' || tb === 'landing')) || (tb === 'stairs' && (ta === 'hall' || ta === 'landing'));
        const dw = Math.min(0.9 * u, 0.8 * (run.hi - run.lo));
        if (open || ((CIRC.includes(ta) || CIRC.includes(tb)) && Math.abs(m - centre) <= dw / 2 + EPS)) kind = 'door';
      } else {
        side = t.own[0].side;
        const party = plan.walls[side] === 'party' && ((side === 'left' && Math.abs(t.c - plan.X0) < EPS) || (side === 'right' && Math.abs(t.c - plan.W) < EPS));
        const op = plan.openings.find((o) => o.floor === floorIndex && o.side === side && m > o.from && m < o.to);
        if (op) kind = op.type;
        else if (!party && !plan.empty) {
          /* bays measured from the floor's own corner (the far one when that axis is flipped), so the pattern moves and mirrors with the plan */
          const O = floor.outline, fl = t.o === 'h' ? plan.flip && plan.flip.x : plan.flip && plan.flip.y, d = t.o === 'h' ? (fl ? O.x1 - m : m - O.x0) : (fl ? O.y1 - m : m - O.y0);
          const bay = 2.2 * u, f = (((d % bay) + bay) % bay) / bay; if (f >= 0.32 && f <= 0.77) kind = 'window'; }
      }
      out.push(t.o === 'h' ? { x0: p0, y0: t.c, x1: p1, y1: t.c, kind, side } : { x0: t.c, y0: p0, x1: t.c, y1: p1, kind, side });
    }
  });
  const depth = (q) => Math.round((q.x0 + q.x1 + q.y0 + q.y1) / u * 1e6); /* in units, so ties break the same way whatever the plan's unit */
  return out.sort((a, b) => depth(a) - depth(b));
}

/* furniture per room type, as fractions of the room [u0, v0, u1, v1, h0, h1 (units), material]; v 0 is the back wall */
const SETS = {
  kitchen: [[.04, .02, .96, .14, 0, .48, 'white'], [.02, .14, .16, .4, 0, .48, 'white'], [.02, .44, .18, .56, 0, 1.15, 'white'], [.35, .55, .7, .75, 0, .38, 'wood']],
  dining: [[.3, .35, .7, .65, 0, .38, 'wood'], [.32, .25, .42, .32, 0, .45, 'dark'], [.58, .25, .68, .32, 0, .45, 'dark'], [.32, .68, .42, .75, 0, .45, 'dark'], [.58, .68, .68, .75, 0, .45, 'dark']],
  living: [[.3, .25, .7, .7, 0, .01, 'rug'], [.68, .27, .9, .6, 0, .32, 'sofa'], [.84, .27, .9, .6, .32, .58, 'sofa'], [.42, .12, .56, .24, 0, .32, 'sofa'], [.44, .36, .56, .48, 0, .22, 'wood'], [.02, .1, .08, .6, 0, .42, 'dark']],
  bedroom: [[.15, .3, .85, .8, 0, .01, 'rug'], [.27, .14, .7, .55, 0, .3, 'white'], [.27, .26, .7, .55, .3, .38, 'blanket'], [.27, .05, .7, .14, 0, .6, 'wood'], [.75, .1, .88, .2, 0, .5, 'wood'], [.05, .05, .25, .2, 0, 1.0, 'wood']],
  bathroom: [[.76, .08, .98, .85, 0, .42, 'white'], [.1, .05, .26, .22, .25, .45, 'white'], [.34, .05, .5, .3, 0, .35, 'white']],
  toilet: [[.2, .06, .45, .34, 0, .35, 'white'], [.6, .06, .82, .22, .25, .45, 'white']],
  hall: [[.2, .3, .7, .8, 0, .01, 'rug'], [.8, .1, .95, .3, 0, .4, 'wood']],
  landing: [[.2, .2, .7, .8, 0, .01, 'rug']],
  utility: [[.06, .05, .46, .28, 0, .5, 'white'], [.5, .05, .9, .28, 0, .5, 'white']],
  office: [[.1, .05, .6, .25, 0, .4, 'wood'], [.3, .3, .42, .42, 0, .45, 'dark'], [.8, .05, .95, .4, 0, .9, 'wood']],
  storage: [[.05, .05, .95, .25, 0, .9, 'wood']],
};

/* the furniture boxes for a room, in plan units. upper: the room is on the first floor (stairs there are a stairwell). */
export function furnitureFor(room, unit, upper) {
  let set = SETS[room.type] || [];
  if (room.type === 'stairs') {
    const n = 9;
    set = upper ? [[.08, .08, .92, .92, 0, .01, 'void'], [.08, .92, .92, .98, 0, .5, 'wood']]
      : Array.from({ length: n }, (_, i) => [.08, 1 - (i + 1) / n, .92, 1 - i / n, 0, (i + 1) * WALL_H * 1.6 / n, 'wood']);
  }
  const min = 0.2 * unit;
  return set.filter(([u0, v0, u1, v1]) => (u1 - u0) * room.w >= min - EPS && (v1 - v0) * room.d >= min - EPS)
    .map(([u0, v0, u1, v1, h0, h1, mat]) => ({ x0: room.x + room.w * u0, y0: room.y + room.d * v0, x1: room.x + room.w * u1, y1: room.y + room.d * v1, h0: h0 * unit, h1: h1 * unit, mat }));
}

/* plan point (x right, y towards the viewer, z up) -> screen point, before scaling */
export function project(x, y, z) { return [(x - y) * 0.866, (x + y) * 0.5 - z]; }

/* the scale and offset that fit these screen points into box, centred, proportions kept */
export function fitBox(points, box) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = (Math.max(...xs) - x0) || 1, bh = (Math.max(...ys) - y0) || 1;
  const k = Math.min(box.w / bw, box.h / bh);
  return { k, dx: box.x + (box.w - bw * k) / 2 - x0 * k, dy: box.y + (box.h - bh * k) / 2 - y0 * k };
}
