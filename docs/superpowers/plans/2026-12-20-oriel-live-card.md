# Oriel live card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users choose the Lovelace card Oriel uses for live camera video (Oriel-wide, with a per-camera override), start the default WebRTC card muted, and size the live frame to the chosen card.

**Architecture:** One new module, `src/live-card.js`, resolves the card config (pure) and creates the card. The Home pop-up (`src/core.js`) and the Security featured camera (`src/pages/security.js`) both call it and switch their frame CSS on a `chosen` flag. The editor gets an object (YAML) field.

**Tech Stack:** Vanilla JS custom element, esbuild (`node build.mjs`), Playwright checks under `dev/`, run by `npm test` (`node dev/check.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-20-oriel-live-card-design.md`

## Global Constraints

- Public project: no personal data, names, camera or area names or the owner's entity IDs anywhere. Test and doc examples use fictional IDs (`camera.front`, `camera.garden`, `input_boolean.door_cam`).
- Defaults are empty. `general.live_card` defaults to `{}`; a `live_card` with no string `type` counts as not set.
- Never throw: a failed or missing card shows `S.camera_unavailable` (pop-up) or `S.live_unavailable` (Security). No new strings except the editor labels in Task 4.
- Cards are created only through `window.loadCardHelpers().createCardElement`.
- With no `live_card`, everything looks and behaves as today except the WebRTC config gains `muted: true`.
- Oriel sets `entity` to the camera on a copy of the config, always.
- `dist/oriel.js` is committed and must be rebuilt (`node build.mjs`) before each run of the checks and each commit.
- No version bump or CHANGELOG entry in this branch: the oriel-release skill does those at release time, with the owner's yes.
- Stage named files only; never stage CLAUDE.md, PROMPT.md or `.claude/`.

## Review Focus

1. A `live_card` that isn't an object (a string, a list, `null`) or has no `type`: falls back as if not set, no throw. Test in Task 1.
2. A chosen card that fails to load (helpers reject, or `createCardElement` rejects): the existing message shows, and Dismiss and Stop still work. Tests in Tasks 2 and 3.
3. The flag turning off while the chosen card is still loading: the pop-up closes and the late card is never added. Test in Task 2.
4. The user's `live_card` itself sets `entity`: Oriel's camera wins. Test in Task 1.
5. Phone width with a portrait card: the sheet's frame stays within 56vh and nothing is clipped or needs a horizontal scroll. Test in Task 2.

---

### Task 0: Branch

- [ ] **Step 1:** `git switch main && git pull --ff-only && git status --short` gives no output, then `git switch -c live-card`.
- [ ] **Step 2:** Commit the spec: `git add docs/superpowers/specs/2026-12-20-oriel-live-card-design.md docs/superpowers/plans/2026-12-20-oriel-live-card.md && git commit -m "docs: live card design and plan"`.

### Task 1: Resolve and create the live card

**Files:**
- Create: `src/live-card.js`
- Create: `dev/live-card.mjs` (pure checks, the same style as `dev/climate-data.mjs`)
- Modify: `src/config.js` (`general.live_card: {}` in the defaults)
- Modify: `dev/check.mjs` (run `dev/live-card.mjs` next to `dev/climate-data.mjs`; add it to the header comment's list as step 4b)

**Interfaces:**
- Produces: `liveCardConfig(camera: string, item: object|undefined, general: object|undefined, hasWebrtc: boolean) -> { cfg: object, chosen: boolean }`
- Produces: `async createLiveCard(camera: string, item: object|undefined, general: object|undefined) -> { card: HTMLElement, chosen: boolean }`. It throws when the helpers or the card fail; callers catch, as today.

- [ ] **Step 1: Write the failing checks in `dev/live-card.mjs`**

```js
import { liveCardConfig } from '../src/live-card.js';
const C = 'camera.front', MINE = { type: 'custom:example-camera-card', auto_live: 'timed' };
check('item live_card wins', eq(liveCardConfig(C, { live_card: { type: 'picture-entity', camera_view: 'live' } }, { live_card: MINE }, true),
  { cfg: { type: 'picture-entity', camera_view: 'live', entity: C }, chosen: true }));
check('Oriel-wide live_card next', eq(liveCardConfig(C, {}, { live_card: MINE }, true), { cfg: { ...MINE, entity: C }, chosen: true }));
check('WebRTC default is muted', eq(liveCardConfig(C, {}, {}, true), { cfg: { type: 'custom:webrtc-camera', entity: C, muted: true }, chosen: false }));
check('picture-entity fallback unchanged', eq(liveCardConfig(C, undefined, undefined, false),
  { cfg: { type: 'picture-entity', entity: C, camera_view: 'live', show_name: false, show_state: false }, chosen: false }));
for (const bad of ['x', ['a'], null, {}, { type: '' }, { type: 3 }])
  check('not set: ' + JSON.stringify(bad), liveCardConfig(C, { live_card: bad }, { live_card: bad }, false).chosen === false);
check('camera wins over a live_card entity', liveCardConfig(C, {}, { live_card: { ...MINE, entity: 'camera.other' } }, false).cfg.entity === C);
const g = { live_card: { ...MINE } }; liveCardConfig(C, {}, g, false);
check('the config is not changed', eq(g, { live_card: MINE }));
```

- [ ] **Step 2:** `node dev/live-card.mjs` fails, because `src/live-card.js` doesn't exist.
- [ ] **Step 3:** Write `liveCardConfig` and `createLiveCard` in `src/live-card.js`. `createLiveCard` passes `!!customElements.get('webrtc-camera')` as `hasWebrtc` and returns `{ card: await helpers.createCardElement(cfg), chosen }`. Add `live_card: {}` to `general` in `src/config.js`.
- [ ] **Step 4:** `node dev/live-card.mjs` passes. `node build.mjs && npm test` passes. No caller uses it yet.
- [ ] **Step 5:** Commit `src/live-card.js src/config.js dev/live-card.mjs dev/check.mjs dist/oriel.js` with "feat: resolve the live camera card".

### Task 2: Home pop-up uses the live card and sizes to it

**Files:**
- Modify: `src/core.js:139-144` (pop-up CSS), `src/core.js:733-745` (`_showCam`, `_hideCam`)
- Modify: `src/phone.js:204` (phone sheet feed)
- Create: `dev/live-popup.mjs` (tablet 1280×800 and phone 360×740, set up like `dev/phone-sheets.mjs`); run it from `dev/check.mjs` after the phone pop-up checks, and add it to the header list in step 6

**Interfaces:**
- Consumes: `createLiveCard(camera, item, general)` from Task 1, called as `createLiveCard(a.camera, a, this._c.general)`.

Fake cards for the checks, defined in `addInitScript` and chosen by `cfg.type`. `createCardElement` records each cfg in `window.__cfgs`:
- `custom:fake-portrait`: a `div` with `width:100%;aspect-ratio:1024/1408` (a card that has its own shape).
- `custom:fake-fill`: an empty `div` with `width:100%;height:100%` (a card that fills its box).
- anything else: today's `div` with the text "camera".

- [ ] **Step 1: Write the failing checks** (tablet unless noted). Turn the flag on as `phone-sheets.mjs` does.
  - `general.live_card = { type: 'custom:fake-portrait' }`: `__cfgs[0].entity === 'camera.front'`. The `.cam` box fits within the 800 px canvas (top ≥ 0, bottom ≤ 800). `.cam` is narrower than 620. The feed's width/height ratio is 1024/1408 within 2%.
  - `custom:fake-fill`: the feed's width/height is 16/9 within 2%, and the card fills the feed.
  - No `live_card`, `webrtc-camera` defined as an empty element: `__cfgs[0]` deep-equals `{ type: 'custom:webrtc-camera', entity: 'camera.front', muted: true }`. The feed is 620×349, as today.
  - Item override: `camera_popups[0].live_card = { type: 'custom:fake-fill' }` with `general.live_card = { type: 'custom:fake-portrait' }` gives `__cfgs[0].type === 'custom:fake-fill'`.
  - Loading: `loadCardHelpers` never resolves, so the feed text is `Starting…`.
  - Failure: `loadCardHelpers` rejects, so the feed text is `Camera unavailable` and Dismiss closes the pop-up.
  - Flag off while loading: a `createCardElement` held by a promise the test resolves after turning the flag off leaves `#bell` without `.show` and the feed empty.
  - Flag off: `#bell` loses `.show` and the feed is empty (the card is removed).
  - Phone, `custom:fake-portrait`: feed height ≤ 56% of 740, the card's rect lies inside the feed's rect, and `document.documentElement.scrollWidth <= 360`.
  - No page errors or console errors in any case.
- [ ] **Step 2:** `node build.mjs && node dev/live-popup.mjs` fails on the portrait, muted, loading and late-card checks.
- [ ] **Step 3:** In `_showCam`, show `S.starting` in the feed, call `createLiveCard`, and drop the result if `this._camKey !== a.flag` by the time it resolves. Clear the text, append the card, and set the feed class `fit` when `chosen`.
  CSS: plain `.feed` keeps 349 px. `.feed.fit` takes the card's height, at least 16:9 (an `aspect-ratio:16/9` box whose child is `height:auto;min-height:100%` behaves this way while the feed's overflow is visible). When the `.cam` would pass the canvas height (800 px less 24 px each side), narrow the `.cam` so the card's shape fits. That needs a `ResizeObserver` on the card in `_showCam`, disconnected in `_hideCam`.
  Phone: `#wrap.phone #bell .feed.fit` drops `aspect-ratio:16/9` and keeps `max-height:56vh`, with the same narrowing.
  No transition on the size change.
- [ ] **Step 4:** `node build.mjs && node dev/live-popup.mjs` passes, then `npm test` passes in full. That includes `phone-sheets.mjs`, `tablet-geometry.mjs` and the 0.6.4 layout match.
- [ ] **Step 5:** Commit `src/core.js src/phone.js dev/live-popup.mjs dev/check.mjs dist/oriel.js` with "feat: pop-up hosts the chosen live card".

### Task 3: Security featured camera uses the live card

**Files:**
- Modify: `src/pages/security.js:49-62` (CSS), `src/pages/security.js:276-301` (`_scPlay`, `_scStopLive`)
- Modify: `dev/security.mjs` (a new numbered section; fake cards as in Task 2, defined after `open()` the way the existing review checks do)

**Interfaces:**
- Consumes: `createLiveCard(m.cfg.camera, m.cfg, this._c.general)` from Task 1.

- [ ] **Step 1: Write the failing checks**
  - `general.live_card = { type: 'custom:fake-portrait' }`, Play: the card's rect lies inside `#scFeat`, its height ≤ the box height, and its centre is the box's centre within 2 px horizontally. `#scFeat` keeps 760×410.
  - The same while live: `.scTm` and `.scTag` are not displayed. `.scBt` sits at the box's top right (its top within 20 px of the box top, its right within 20 px of the box right). `.scL` is still shown.
  - `custom:fake-fill`: the card fills the box.
  - Timer: `security.live_seconds: 1`. A chosen card is still live after 1.5 s. With no `live_card`, the default card has stopped after 1.5 s.
  - No `live_card`: the overlays and the bottom-right Stop are as today.
  - Phone (360×740, `custom:fake-portrait`): the card lies inside `#scFeat`.
- [ ] **Step 2:** `node build.mjs && node dev/security.mjs` fails on these checks.
- [ ] **Step 3:** In `_scPlay`, call `createLiveCard` and keep the existing token check. Set `chosen` as a `chosen` class on `#scFeat` and start `liveTimer` only when not chosen. `_scStopLive` removes the class.
  CSS under `#scFeat.chosen.live`: the `.scLive` child is centred and contained (`max-width:100%;max-height:100%`, without cropping). `.scTm` and `.scTag` are hidden. `.scBt` moves to `top:14px;right:14px;bottom:auto`.
- [ ] **Step 4:** `node build.mjs && node dev/security.mjs` passes, then `npm test` passes in full.
- [ ] **Step 5:** Commit `src/pages/security.js dev/security.mjs dist/oriel.js` with "feat: Security live view hosts the chosen card".

### Task 4: Editor field and docs

**Files:**
- Modify: `src/editor/schema.js` (a builder `const obj = (name) => ({ name, selector: { object: {} } });`; add `obj('live_card')` to `general` main fields, the `camera_popups` item fields and the `security.cameras` item fields)
- Modify: `src/strings.js` (ED labels `general.live_card`: 'Live video card (YAML, empty: automatic)', `home.camera_popups.live_card`: 'Live video card for this pop-up (YAML)', `security.cameras.live_card`: 'Live video card for this camera (YAML)'; one help line `help.general.live_card`: 'Any card config. Oriel fills in the camera.')
- Modify: `dev/fake-ha-form.js` (an `object` selector: a `textarea` filled with `JSON.stringify(value, null, 2)`; on change it parses JSON, sets the value when the text is valid, removes it when the text is empty, and leaves the data unchanged when the text is invalid)
- Modify: `dev/editor.mjs` (checks)
- Modify: `docs/configuration.md` (a `live_card` row in General; `live_card` added to the `camera_popups` row and the Security `cameras` row; a note under `live_seconds` that it applies only to the default card), `docs/features.md` (a short "Choose the live video card" entry). The example turns off the chosen card's own name or header.

- [ ] **Step 1: Write the failing checks in `dev/editor.mjs`**
  - Typing `{"type":"custom:example-camera-card"}` into the General `live_card` field gives `config.general.live_card` deep-equal to that object, and every other key is unchanged.
  - The same inside a `camera_popups` item and a `security.cameras` item.
  - Invalid JSON leaves the config unchanged and raises no page error.
  - A config with `live_card` set passes through unchanged when another field is edited (the existing pass-through check, with `live_card` added to its config).
- [ ] **Step 2:** `node build.mjs && node dev/editor.mjs` fails.
- [ ] **Step 3:** Add the schema fields, labels, help and fake selector. Update the docs.
- [ ] **Step 4:** `node build.mjs && npm test` passes in full.
- [ ] **Step 5:** Commit `src/editor/schema.js src/strings.js dev/fake-ha-form.js dev/editor.mjs docs/configuration.md docs/features.md dist/oriel.js` with "feat: live card in the editor and docs".

### Task 5: Finish

- [ ] **Step 1:** Personal-data grep over the branch diff (`git diff main --stat` and `git diff main | grep -iE` for the owner's camera names, areas and entity prefixes, which are listed in the private CLAUDE.md). It finds nothing.
- [ ] **Step 2:** Run `npm test` once more. All pass.
- [ ] **Step 3:** Code review with superpowers:requesting-code-review and the review-checklist skill. Stop and report to the owner.
- [ ] **Step 4 (needs the owner's yes):** Live check on the owner's Home Assistant: their brand camera card in the doorbell pop-up. Check portrait sizing, that it starts muted, that Talk and Mute work, and that the pop-up closes on flag off and on Dismiss. Also the Security live view. This needs a dev build on live HA and a dashboard config change, so ask before either.
- [ ] **Step 5 (needs the owner's yes):** Release through the oriel-release skill: PR, CI green, merge, and the workflow tags.
