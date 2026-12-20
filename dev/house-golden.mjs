/* Checks the Home house drawing has not changed for one- and two-floor plans: each plan's markup must equal its saved
   copy in dev/house-golden/ byte for byte. Usage: node dev/house-golden.mjs (exits 1 on a difference);
   node dev/house-golden.mjs --write saves the copies again (only when a change to the drawing is meant). */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { normalisePlan } from '../src/house-geom.js';
import { houseSvg } from '../src/house-art.js';
import { EXAMPLE_HOUSE } from '../src/editor/schema.js';

const BOX = { x: -300, y: -280, w: 760, h: 800 }; /* as src/house.js */
const CTX = { hasSolar: true, hasBatt: true, packs: 2, grid: { columns: 5, rows: 3 } };
const DIR = new URL('./house-golden/', import.meta.url);
const ex = (extra) => Object.assign(JSON.parse(JSON.stringify(EXAMPLE_HOUSE)), extra || {});
const ground = EXAMPLE_HOUSE.floors[0], first = EXAMPLE_HOUSE.floors[1];

const PLANS = {
  'empty': [{}, CTX], 'empty-noctx': [{}, {}],
  'example': [ex(), CTX],
  'mirror': [ex({ mirror: true }), CTX],
  'back': [ex({ view: 'back' }), CTX],
  'party': [ex({ walls: { left: 'party', right: 'party' } }), CTX],
  'kit-front': [ex({ kit: { side: 'front', at: 2 } }), CTX],
  'kit-left': [ex({ kit: { side: 'left', at: 2 } }), CTX],
  'kit-right': [ex({ kit: { side: 'right', at: 2 } }), CTX],
  'gardens': [ex({ plot: { back_garden: 4, front_garden: 2, driveway: 'left' } }), CTX],
  'roof-off': [ex({ roof: false }), CTX],
  'openings': [ex({ openings: [{ floor: 0, side: 'front', from: 6, to: 7, type: 'door' }, { floor: 0, side: 'back', from: 1, to: 3, type: 'window' }, { floor: 1, side: 'left', from: 1, to: 2, type: 'window' }] }), CTX],
  'furniture': [ex({ furniture: [{ floor: 0, rect: [1, 1, 1, 1], height: 20 }, { floor: 1, type: 'stairs', rect: [6, 4, 1, 2] }] }), CTX],
  'one-floor': [{ floors: [ground] }, CTX],
  'first-only': [{ floors: [{ name: 'Ground floor', rooms: [{ name: 'Bad', rect: [0, 0, 0, 1] }] }, first] }, CTX],
};

const write = process.argv.includes('--write');
if (write && !existsSync(DIR)) mkdirSync(DIR);
let bad = 0;
for (const [name, [house, ctx]] of Object.entries(PLANS)) {
  const svg = houseSvg(normalisePlan(house, ctx), BOX).svg, file = new URL(name + '.svg', DIR);
  if (write) { writeFileSync(file, svg); console.log('wrote', name); continue; }
  const same = existsSync(file) && readFileSync(file, 'utf8') === svg;
  console.log(same ? 'PASS' : 'FAIL', name);
  if (!same) bad++;
}
if (bad) { console.log(bad + ' plan(s) draw differently from their saved copy'); process.exit(1); }
