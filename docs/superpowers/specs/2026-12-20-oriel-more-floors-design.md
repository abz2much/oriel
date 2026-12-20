# More floors and a basement in the Home house drawing

Issue #49 asks for homes that are not two storeys: a basement, more floors above ground, and a floor under the roof.
An outbuilding (garage, carport) was also asked for; it is a separate later step and not part of this design.

## Intent

The house drawing on Home shows who is in which room. Today it draws at most two floors (ground and first), so
anyone with a basement, a third floor or a loft room cannot draw their home. Oriel is public: this is for every
user's own plan, set in the editor. Nothing in it is specific to one house.

## Goals

- Up to five floors in the plan, drawn all at once, so presence shows anywhere in the house at a glance.
- An optional basement: a "Below ground" tick on the first floor of the list.
- A "Show basement on the tablet" option that appears in the editor only once a basement is set. On by default.
- Doors and windows on outside walls, and the older furniture boxes, can be placed on any floor.

## Non-goals

- Outbuildings (garage, carport): a later step.
- A special attic shape (sloped walls). An attic is simply the top floor; the roof floats above whatever floor is on top, as today.
- Split levels or freely numbered levels.
- A switch on the tablet screen itself. The basement option lives in the editor.
- Drawing the basement dug into the ground (earth cut-away). Possible later polish on top of this.

## Anti-goals

- Any change for homes with one or two floors and no basement. Their drawing must stay exactly as it is now, pixel for pixel.
- Any config that worked before needing to be edited.
- Anything that only fits the owner's house.

## Approaches considered

1. **List order plus a "Below ground" tick (chosen).** Floors count up from the bottom of the editor list. If the first
   floor has `below_ground: true` it is level -1 and the rest are 0, 1, 2... Existing `floor: 0` / `floor: 1` on
   openings and furniture keep their meaning. Least new code, uses the existing editor list.
2. **A level number typed on each floor.** Handles split levels, but is easy to get wrong (two floors at 1, a gap at
   2) and makes the form clunkier. Nobody asked for split levels.
3. **As 1, with the basement dug into the ground.** Reads best, but it is the most new drawing code and one more piece
   of art to keep right in every theme. Left for later.

The owner picked 1.

## Layout (decided)

Of three mockups (same gap and everything smaller; floors closer together; floors stepped sideways) the owner chose
**closer floors**: the floors stay stacked as one building and move closer together as their number grows, so the
picture stays about today's size inside the same box on the tablet.

- With two levels the gap between floors is today's (`GAP` = 10.2 units). It shrinks only from three levels up.
  At five levels it is about 4.6 units (the spacing of the approved mockup). The exact rule in between is the
  builder's; it must give today's value at two levels and never make the picture taller than today's two-floor picture
  at the same plan size.
- Closer floors cover the back rooms of the floor below. Accepted: room labels are drawn on top of the whole picture
  (`src/house.js`, `_buildHouse`), so a room with someone in it still shows its name.
- The basement is drawn below the garden, pulled apart like every other floor (as in the mockup).
- The roof floats above the top floor, as today.

## Settings (decided)

In `home.house`:

- `floors`: up to **5** entries (was 2), listed from the bottom up. The editor list's `max` becomes 5 and its label
  "Floors (up to 5, bottom first)".
- `floors[0].below_ground: true`: makes the first floor the basement (level -1). Ignored on any other floor, and
  ignored when it is the only floor with rooms (a lone floor is always the ground floor).
- `show_basement`: default `true`. When `false`, the basement is left out of the drawing entirely, as if it were not
  in the plan: the other floors keep their levels, and the basement's rooms get no glow and no label. In the editor it
  appears only while `floors[0].below_ground` is true.
- `openings[].floor` and `furniture[].floor`: the level the item is on: -1 basement, 0 ground, 1 first, up to 4.
  The editor's number field for openings allows -1 to 4, and its label explains the numbers.

Levels: with a basement, levels are -1, 0, 1, 2, 3 (basement plus up to four above ground). Without one, 0 to 4.

## Behaviour that must hold

- The ground floor (level 0), not the lowest floor, anchors what sits at ground level: the garden, the driveway, the
  patio, the inverter and battery kit and its `kit.at` position, and the front-door path. Today these use the lowest
  floor (`plan.floors[0]` in `house-geom.js` and `house-art.js`); with a basement that would be wrong. When the ground
  floor has no rooms yet, use the lowest floor above ground; if there is none, the lowest floor.
- A floor with no valid rooms keeps its level, as today ("each keeps its level even when the other has no valid room
  yet").
- Stairs: on a floor above ground they draw as a stairwell (as today for the first floor); in the basement and on the
  ground floor they draw as steps. `furnitureFor(room, unit, upper)` already takes `upper`; `upper` means level > 0.
- An opening or furniture box whose `floor` names a level that is not in the plan is not drawn, and does not throw.
- Bad values (`floor: "x"`, `below_ground: "yes"`, more than five floors) never throw: non-numbers count as ground,
  non-`true` counts as not below ground, floors past the fifth are ignored.
- The empty plan (no floors set) stays the plain two-floor outline it is today.
- The phone layout draws the same plan; it must not break with five floors or a basement.

## Constraints

- Vanilla JS, no new dependencies. The geometry stays pure in `src/house-geom.js` (no DOM), the markup in
  `src/house-art.js`, labels and updates in `src/house.js`.
- No personal data in code, tests, docs or screenshots: use the editor's generic example house and made-up rooms.
- Strings go in `src/strings.js`; the editor schema in `src/editor/schema.js`.
- `node dev/check.mjs` (`npm test`) must pass, including "tablet layout matches the 0.6.4 bundle". That check is the
  proof that two-floor homes did not change.
- Docs: `docs/configuration.md` (house section, now "two floors" in several places) and the changelog at release.

## Left to the builder

- **The editor showing a field only when another is set.** The editor has no conditional fields today
  (`src/editor/schema.js` builders `txt`, `num`, `bool`, `opts` take no condition). `show_basement` needs one: shown
  only while `house.floors.0.below_ground` is true. Add the smallest mechanism that does this.
- Where the "Below ground" tick appears: on every floor item in the list (honoured only on the first), or only on the
  first. Either is fine if the help text says it applies to the first floor.
- The exact gap rule between two and five levels, within the limits above.
- Whether the dashed guide lines between floors change with closer floors.
- Tests: new checks for five floors, a basement, `show_basement: false`, openings and furniture on levels -1 and 2..4,
  bad values, and the ground-level anchoring with a basement; plus the existing suite unchanged.
