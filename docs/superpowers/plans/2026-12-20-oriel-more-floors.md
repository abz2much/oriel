# More Floors and a Basement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Home house drawing takes up to five floors, an optional basement ("Below ground" on the first floor) and a "Show basement in the house drawing" option, with one- and two-floor homes drawn exactly as today.

**Architecture:** `normalisePlan` (src/house-geom.js) works out each floor's level from its list position and `below_ground`, drops the basement when `show_basement` is false, spaces floors with a new `floorGap(span)`, and names the ground floor as `plan.anchor` for everything at ground level. `houseSvg` (src/house-art.js) anchors the garden and kit on `plan.anchor` instead of `floors[0]`. The editor gains a `when` condition on fields so `show_basement` shows only while a basement is set.

**Tech Stack:** vanilla JS (ES modules), esbuild via `node build.mjs`, Node and Playwright checks under `dev/`, run by `npm test` (`node dev/check.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-20-oriel-more-floors-design.md` (approved mockup: `docs/superpowers/specs/2026-12-20-oriel-more-floors-mockups.png`)

## Global Constraints

- One- and two-floor homes without a basement draw exactly as today: the Task 1 golden files must still match byte for byte at the end.
- Up to **5** floors in `home.house.floors`, listed from the bottom up; floors past the fifth are ignored.
- `floors[0].below_ground: true` makes the first floor the basement (level -1); ignored on any other floor and when it is the only floor with rooms. Only the value `true` counts.
- `home.house.show_basement`, default `true`; `false` leaves the basement out of the drawing only. Climate and other pages are unchanged.
- `openings[].floor` / `furniture[].floor`: -1 basement, 0 ground, 1 first, up to 4. Non-numbers count as 0. A level not in the plan is not drawn.
- Floor gap: 10.2 units at two levels, about 4.6 at five.
- No throws on any input. No personal data in code, tests, docs or golden files (use made-up rooms).
- Vanilla JS, no new dependencies. Geometry stays pure (no DOM) in `src/house-geom.js`.
- Commit `dist/oriel.js` rebuilt (`node build.mjs`) with each task that changes `src/`.
- Stage named files only. Never stage `private/`, `reference/`, `CLAUDE.md`, `PROMPT.md`, `.claude/`, `.superpowers/`.

## Review Focus

- `show_basement: false` while someone is in a basement room: no glow, no label, no error (Task 3 test `card: hidden basement has no label`).
- `below_ground: true` on the second or a later floor: ignored, that floor stays above ground (Task 2 test `below_ground only on the first floor`).
- Six or more floors typed in YAML: the first five draw, no throw (Task 2 test `past five floors ignored`).
- Only the basement has rooms: it is the ground floor, and the garden and kit sit on it (Task 2 test `lone below-ground floor is the ground`).
- `kit.at` with a basement wider than the ground floor: the kit stays on the ground floor's wall (Task 2 test `kit clamps to the ground floor with a basement`).

---

### Task 1: Golden copies of today's drawing

**Files:**
- Create: `dev/house-golden.mjs`, `dev/house-golden/*.svg`
- Modify: `dev/check.mjs` (run it next to `dev/house-geom.mjs`, step 14)

**Interfaces:**
- Produces: `node dev/house-golden.mjs` exits 0 when every plan's `houseSvg(normalisePlan(house, ctx), BOX).svg` equals its saved file, 1 and names the plan otherwise. `node dev/house-golden.mjs --write` (re)writes the files. `BOX = { x: -300, y: -280, w: 760, h: 800 }` (as `src/house.js`).

This task adds no feature, so the check passes from the start: it is the baseline the later tasks must keep. It must be committed before any `src/` change.

- [ ] **Step 1: Write `dev/house-golden.mjs`** with these named plans, each one or two floors and made-up rooms, and the ctx shown:
  `empty` (`{}`), `example` (the editor's `EXAMPLE_HOUSE` from `src/editor/schema.js`), `mirror` (example + `mirror: true`), `back` (example + `view: 'back'`), `party` (example + `walls: { left: 'party', right: 'party' }`), `kit-front`, `kit-left`, `kit-right` (example + `kit: { side, at: 2 }`), `gardens` (example + `plot: { back_garden: 4, front_garden: 2, driveway: 'left' }`), `roof-off` (example + `roof: false`), `openings` (example + front door and back window on floor 0, a window on floor 1), `furniture` (example + one older box on floor 0 and stairs on floor 1), `one-floor` (example's ground floor only), `first-only` (ground floor with no valid rooms, first floor set).
  ctx: `{ hasSolar: true, hasBatt: true, packs: 2, grid: { columns: 5, rows: 3 } }`, and for `empty` also `{}`.
- [ ] **Step 2: Write the files:** `node dev/house-golden.mjs --write`. Expected: one `.svg` per plan in `dev/house-golden/`.
- [ ] **Step 3: Run the check:** `node dev/house-golden.mjs`. Expected: every plan PASS, exit 0.
- [ ] **Step 4: Prove it catches a change:** temporarily set `WALL_H` in `src/house-geom.js` to `0.96`, run the check. Expected: FAIL naming plans. Put `0.95` back and confirm PASS (`git diff src/` empty).
- [ ] **Step 5: Add it to `dev/check.mjs`** after the house geometry step, with an `ok(...)` line "house drawing unchanged for one- and two-floor plans (dev/house-golden.mjs)".
- [ ] **Step 6: Commit**

```bash
git add dev/house-golden.mjs dev/house-golden dev/check.mjs
git commit -m "test: golden copies of the two-floor house drawing"
```

### Task 2: Levels, basement and spacing in the plan

**Files:**
- Modify: `src/house-geom.js` (`normalisePlan`, new export `floorGap`), `src/config.js` (house defaults)
- Test: `dev/house-geom.mjs`

**Interfaces:**
- Consumes: Task 1's check (must still pass).
- Produces:
  - `export function floorGap(span: number): number` in `src/house-geom.js`: `span <= 2` → `GAP` (10.2); `span >= 5` → 4.6; between, linear: 3 → 8.333…, 4 → 6.466…. `span` = highest drawn level − lowest drawn level + 1.
  - `normalisePlan(...)` result: each floor `{ level, z: level * floorGap(span) * unit, rooms, outline }` with `level` in −1..4; new field `anchor: number`, the index in `floors` of the ground floor (level 0) if drawn, else the lowest drawn floor above ground, else 0.
  - Openings and furniture keep `floor` as the numeric level (−1..4; non-numbers → 0).
  - `DEFAULT_CONFIG.home.house.show_basement === true` in `src/config.js`.

- [ ] **Step 1: Write the failing checks** in `dev/house-geom.mjs` (a new section; `F(n)` is a made-up one-room floor):

```js
check('floorGap: 10.2 at two, 4.6 at five, linear between', floorGap(1) === GAP && floorGap(2) === GAP && Math.abs(floorGap(3) - 8.3333) < 1e-3 && Math.abs(floorGap(4) - 6.4667) < 1e-3 && floorGap(5) === 4.6 && floorGap(9) === 4.6);
const five = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2), F(3), F(4)] }, CTX);
check('basement plus four: levels -1..3', eq(five.floors.map((f) => f.level), [-1, 0, 1, 2, 3]));
check('five levels: z uses floorGap(5)', Math.abs(five.floors[0].z + 4.6 * five.unit) < 1e-6 && Math.abs(five.floors[4].z - 3 * 4.6 * five.unit) < 1e-6);
check('anchor is the ground floor', five.anchor === 1);
check('no basement: five floors are levels 0..4', eq(normalisePlan({ floors: [F(0), F(1), F(2), F(3), F(4)] }, CTX).floors.map((f) => f.level), [0, 1, 2, 3, 4]));
check('past five floors ignored', normalisePlan({ floors: [F(0), F(1), F(2), F(3), F(4), F(5), F(6)] }, CTX).floors.length === 5);
check('below_ground only on the first floor', eq(normalisePlan({ floors: [F(0), { ...F(1), below_ground: true }] }, CTX).floors.map((f) => f.level), [0, 1]));
check('below_ground must be true', eq(normalisePlan({ floors: [{ ...F(0), below_ground: 'yes' }, F(1)] }, CTX).floors.map((f) => f.level), [0, 1]));
const lone = normalisePlan({ floors: [{ ...F(0), below_ground: true }, { rooms: [] }] }, CTX);
check('lone below-ground floor is the ground', lone.floors.length === 1 && lone.floors[0].level === 0 && lone.floors[0].z === 0 && lone.anchor === 0);
const hidden = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2)], show_basement: false }, CTX);
check('show_basement false: basement left out, others keep their levels', eq(hidden.floors.map((f) => f.level), [0, 1]) && hidden.anchor === 0);
check('show_basement false: two floors left space like today', Math.abs(hidden.floors[1].z - GAP * hidden.unit) < 1e-6);
const lv = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2), F(3)], openings: [{ floor: -1, side: 'front', from: 1, to: 2 }, { floor: 2, side: 'back', from: 1, to: 2, type: 'window' }, { floor: 'x', side: 'left', from: 1, to: 2 }] }, CTX);
check('openings keep their level; non-number counts as ground', eq(lv.openings.map((o) => o.floor), [-1, 2, 0]));
check('furniture keeps its level', normalisePlan({ floors: [F(0), F(1), F(2)], furniture: [{ floor: 2, rect: [0, 0, 1, 1] }] }, CTX).furniture[0].floor === 2);
const wide = normalisePlan({ floors: [{ name: 'B', below_ground: true, rooms: [{ rect: [-5, 0, 20, 6] }] }, F(1)], kit: { side: 'back', at: -4 } }, CTX);
check('kit clamps to the ground floor with a basement', wide.kit && wide.kit.at >= wide.floors[wide.anchor].outline.x0 - 1e-9);
check('show_basement defaults to true', DEFAULTS.home.house.show_basement === true);
```

  (`F(n)` returns `{ name: 'Floor ' + n, rooms: [{ name: 'Room ' + n, type: 'other', rect: [0, 0, 10, 6] }] }`; `eq` is JSON equality; import `floorGap` and `GAP`.)
  Also update the existing check at `dev/house-geom.mjs:110` only if its text says "up to two"; its assertions stay.

- [ ] **Step 2: Run:** `node dev/house-geom.mjs`. Expected: FAIL on the new checks (`floorGap` is not exported), old checks still PASS.
- [ ] **Step 3: Implement in `src/house-geom.js`:** `floorGap(span)` as above; in `normalisePlan` take up to 5 floor entries (was `.slice(0, 2)`), give entry `i` the level `i - 1` when entry 0 has `below_ground === true` and at least one other entry has a valid room, else `i`; drop level −1 when `h.show_basement === false`; compute `span` over drawn levels; set `z = level * floorGap(span) * unit`; compute `anchor`; build `g0` (used for the kit) from `floors[anchor]`, not `floors[0]`; openings and furniture `floor: fin(o.floor) ? clamp(Math.round(num(o.floor)), -1, 4) : 0`. The empty plan stays as today (levels 0 and 1, `anchor` 0). Add `show_basement: true` to the house defaults in `src/config.js`.
- [ ] **Step 4: Run:** `node dev/house-geom.mjs` → all PASS; `node dev/house-golden.mjs` → all PASS.
- [ ] **Step 5: Build and commit**

```bash
node build.mjs
git add src/house-geom.js src/config.js dev/house-geom.mjs dist/oriel.js
git commit -m "feat: house plan takes five floors and a basement"
```

### Task 3: Drawing on the ground floor, and the card

**Files:**
- Modify: `src/house-art.js`
- Test: `dev/house-geom.mjs` (markup checks), `dev/house.mjs` (card checks)

**Interfaces:**
- Consumes: `plan.anchor`, floor `level` and `z` from Task 2.
- Produces: `houseSvg(plan, box)` unchanged in signature and return shape; garden, patio, fences, driveway, front path, tree positions and the kit use `plan.floors[plan.anchor]`; the kit markup is emitted right after the anchor floor's walls (was `fi === 0`).

- [ ] **Step 1: Write the failing checks.** In `dev/house-geom.mjs`:

```js
const P5 = normalisePlan({ floors: [{ ...F(0), below_ground: true }, F(1), F(2), F(3), F(4)], plot: { back_garden: 3, front_garden: 2, driveway: 'left' } }, { hasSolar: true, hasBatt: true, packs: 1 });
const s5 = houseSvg(P5, BOX).svg;
check('art: five slabs', (s5.match(/data-part="slab"/g) || []).length === 5);
check('art: the basement slab comes after the garden', s5.indexOf('data-part="plot"') < s5.indexOf('data-part="slab"'));
check('art: the kit follows the ground floor, not the basement', /* index of the kit markup lies between the 2nd and 3rd slab */ kitBetween(s5, 2, 3));
check('art: the garden sits on the ground floor', gardenMatches(P5, s5)); // plot box built from floors[anchor].outline
check('art: basement stairs are steps, upper-floor stairs a stairwell', stairsKinds(-1) === 'steps' && stairsKinds(0) === 'steps' && stairsKinds(2) === 'stairwell');
```

  (`stairsKinds(level)`: draw a plan whose floor at that level has one `stairs` room and report `'stairwell'` if its markup has the `voidT` fill (`HOUSE_ART.voidT`), else `'steps'`; today's code already passes `fl.level > 0` as `upper`, so this check may pass at once and guards the rule. `kitBetween(svg, a, b)`: the first kit element's index lies after the a-th and before the b-th `data-part="slab"`. `gardenMatches`: the plot polygon's points equal those `houseSvg` gives for the same plan with the basement removed via `show_basement: false`, since the ground floor and garden are the same.)
  In `dev/house.mjs` (card, tablet and phone): a config with five floors where the basement room has `presence: 'binary_sensor.basement_motion'` (state `on`) and `name: 'Store'`:
  `card: five floors draw` — 5 slabs, no console errors; `card: basement label shows` — a visible pill named "Store"; `card: hidden basement has no label` — same with `show_basement: false`: 4 slabs, no pill "Store", no glow element for it, no errors; `phone: five floors, no errors` — phone layout renders, no errors, no horizontal overflow.
- [ ] **Step 2: Run:** `node dev/house-geom.mjs`, `node dev/house.mjs`. Expected: the kit and garden checks FAIL (they still use `floors[0]`); others may pass.
- [ ] **Step 3: Implement in `src/house-art.js`:** replace `plan.floors[0].outline` (line 46) with `plan.floors[plan.anchor].outline`, and `fi === 0 && plan.kit` (line 154) with `fi === plan.anchor && plan.kit`. Check the openings filter at line 67 (front path) uses the anchor floor's level.
- [ ] **Step 4: Run:** `node dev/house-geom.mjs`, `node dev/house.mjs`, `node dev/house-golden.mjs`. Expected: all PASS.
- [ ] **Step 5: Build and commit**

```bash
node build.mjs
git add src/house-art.js dev/house-geom.mjs dev/house.mjs dist/oriel.js
git commit -m "feat: house drawing anchors the garden and kit on the ground floor"
```

### Task 4: Editor and docs

**Files:**
- Modify: `src/editor/schema.js`, `src/editor/editor.js` (`_node`), `src/strings.js`, `dev/fake-ha-form.js` (only if needed), `docs/configuration.md`
- Test: `dev/editor.mjs`

**Interfaces:**
- Consumes: the setting names from Task 2.
- Produces: a field may carry `when: '<path relative to the same object>'`; `_node` leaves the field out while `getPath(obj, when) !== true`, and the editor re-renders when a value at a path some field's `when` names changes. `bool(name, when)` gains the optional second argument.

- [ ] **Step 1: Write the failing checks** in `dev/editor.mjs`, using its existing helpers to open Home › House:
  `editor: floors list allows five` — five floors can be added, the add button is gone at five; `editor: below ground tick on floors` — each floor item has a `below_ground` field; `editor: show basement hidden without a basement` — no `house.show_basement` field; `editor: show basement appears with a basement` — tick `below_ground` on floor 1, the field appears and saving gives `show_basement` only if set; `editor: show basement goes again` — untick, the field is gone; `editor: openings floor runs -1 to 4` — the field's selector has `min: -1, max: 4`; `editor: labels` — the label texts below are shown.
- [ ] **Step 2: Run:** `node dev/editor.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement.** Schema: floors list `max: 5`; floor item fields `[txt('name'), bool('below_ground')]`; house fields add `bool('house.show_basement', 'house.floors.0.below_ground')` after `house.roof`; openings `num('floor', -1, 4, 1)`. `_node`: filter fields on `when`; after a value change, call `this._render()` when the changed absolute path is named by a `when`. Strings (`ED` in `src/strings.js`), exact copy:
  - `'home.house.floors': 'Floors (up to 5, bottom first)'`
  - `'home.house.floors.below_ground': 'Below ground (basement)'`
  - `'help.home.house.floors.below_ground': 'Only on the first floor in the list: it becomes the basement, drawn under the garden.'`
  - `'home.house.show_basement': 'Show basement in the house drawing'`
  - `'help.home.house.show_basement': 'Only changes the drawing on Home. Climate still lists basement rooms.'`
  - `'home.house.openings.floor': 'Floor (-1: basement, 0: ground, 1: first, up to 4)'`
  Docs, `docs/configuration.md` house section: "Up to two floors are drawn" becomes up to five, listed from the bottom up; add `below_ground` and `show_basement` with a short YAML example (made-up rooms), the levels −1..4 for openings and furniture, and that closer floors make a tall house draw smaller.
- [ ] **Step 4: Run:** `node dev/editor.mjs` → all PASS; then the whole suite `npm test` (about 15 minutes). Expected: 37/37 ok (36 today plus the golden check), exit 0.
- [ ] **Step 5: Build and commit**

```bash
node build.mjs
git add src/editor/schema.js src/editor/editor.js src/strings.js docs/configuration.md dev/editor.mjs dist/oriel.js
git commit -m "feat: editor takes five floors, a basement and its show option"
```

(Add `dev/fake-ha-form.js` to the commit only if it changed.)
