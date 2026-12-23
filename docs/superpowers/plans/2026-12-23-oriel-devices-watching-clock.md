# Devices list, Watching and the clock: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a list of every measured device to Energy, a list of watched sensors to System, and a time and date that are easy to spot on every page.

**Architecture:** Pure logic goes in the existing `*-data.mjs`-tested modules (`energy-data.js`, `system-data.js`). The header's give-way rule becomes one function in `core.js`, replacing the fitting part of `_pxChip`. The devices dialog follows the existing `#syConf` pattern, so the phone's sheet code picks it up.

**Tech Stack:** Vanilla JS, shadow DOM, esbuild, Playwright check scripts.

**Spec:** `docs/superpowers/specs/2026-12-23-oriel-devices-watching-clock-design.md`

## Global Constraints

- Branch `feature/proxmox-card`. Do not push. Version stays 0.19.0.
- `npm run build` before any `dev/*.mjs` page check: they read `dist/oriel.js`. Commit `dist/oriel.js` with its source.
- No personal data or real entity IDs. Stage named files only. No AI attribution in commits.
- Every setting optional. A missing entity never throws. Never show 0 for something not reporting.
- Colours only from existing `--oriel-*` variables and `ENERGY`. Text at least 12 px. Tap areas at least 44 px.
- Tablet clock: time 34 px, date 17 px; stacked: time 28 px, date 13 px. Phone clock: 25 px and 12.5 px.
- All text through `S` / `t`; editor labels through `ED`.

## Existing checks this changes on purpose

| Check | Why |
|---|---|
| `dev/system.mjs` "notice on the phone" | Expects the full text at 390 px. The approved design always uses icon and number on a phone. |
| `dev/phone.mjs:137` "weather and clock chips are whole" | Looks for the clock inside the scrolling row. It is now fixed outside it. The check still requires both to be whole. |
| `dev/energy.mjs:75` "says where it comes from" | The "All N" button takes that text's place. |
| `dev/tablet-geometry.mjs` baseline | The header changed. The file's own rule: copy the new bundle to `dev/baseline/`, add the reason to its comment and the changelog. Done once, in Task 6, after reviewing that only the header and the Big consumers heading differ. |

## Added to the design (approved with this plan)

**Phone weather pill.** With the clock fixed at the left, a 360 px phone has about 95 px for pills, too little for
"Outside 9°". When the full text does not fit, the pill shows its icon and "9°". The full text stays as its
accessible name. Without this the weather would vanish from narrow phones.

## Review Focus

1. A long date in another language (German "Mi., 23. Dez.") or a right-to-left one: nothing overlaps. Task 1.
2. The date changes at midnight without a reload. Task 1.
3. A limit saved as text (`"20"`), a negative value, or 0 as a limit: compared as numbers, 0 is a real limit. Task 4.
4. Energy settings stop loading, or the page changes by itself, while the devices list is open: it closes or keeps its last values, with no error. Task 3.
5. 40 devices, or names of 40 characters: the list scrolls, names are cut with "…", numbers stay whole. Task 3.

---

### Task 1: The clock in the header

**Files:**
- Modify: `src/core.js` (header CSS 40-48, `_buildStatic`, `_clock`, `_updateHeader`), `src/phone.js` (header CSS 38-43), `src/pages/system.js` (`_pxChip`), `src/strings.js` (`general.clock` label)
- Test: `dev/ux.mjs`, `dev/phone.mjs`, `dev/system.mjs`

**Interfaces:**
- Produces: `#clk` as a direct child of `#hdr`'s chip area holding `<b>` (time) and `<span>` (date). On the tablet it is the first item in `#hchips`; on a phone it sits in `#hdr` before `#hchips`. Class `stack` puts the date under the time.
- Produces: `_hdrFit()` in core, run after every header update, on resize and after fonts load. `_pxChip()` keeps making the notice and its texts (`Y.nt = { full, short }`), and leaves fitting to `_hdrFit()`.

- [ ] **Step 1: Write the failing checks**

`dev/ux.mjs`, with the clock frozen at 2026-12-23 10:45, for every page at 1280x800:
```js
check('clock: time and date on every page', pages.every((p) => p.time === '10:45' && p.date === 'Wed 23 Dec'), pages);
check('clock: 34 and 17 px, no pill', c.timePx === 34 && c.datePx === 17 && c.bg === 'rgba(0, 0, 0, 0)', c);
check('clock: first in the header', c.index === 0, c);
check('clock off: no time or date in the header', off.clk === false, off);
check('clock: the date changes at midnight', after === 'Thu 24 Dec', after); /* page.clock from 23:59:50, run 30 s */
check('clock: German and Arabic dates overlap nothing', langs.every((l) => l.overlaps === 0), langs);
```
`dev/system.mjs`, beside the existing notice checks, at 1024x768 with long names:
```js
check('header: the notice shortens before the date moves', a.text === '9' && !a.stack && a.pill, a);
check('header: then the date moves under the time', b.stack && b.timePx === 28 && b.pill, b);
check('header: then the Nova pill hides, the time stays', c.time === '10:45' && !c.pill && c.overlaps === 0, c);
```
Change the phone notice check to expect `'9'` at 390 and 360, with `label` still `'Proxmox · 9 updates'`.
`dev/phone.mjs`, at every phone size:
```js
check(`clock at ${W}x${H}: fixed, whole, date under time`, k.whole && k.fixedAfterScroll && k.dateTop >= k.timeBottom, k);
check(`weather at ${W}x${H}: whole, full text as its name`, w.whole && w.label === 'Outside 9°', w);
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm run build && node dev/ux.mjs; node dev/system.mjs; node dev/phone.mjs`
Expected: the new checks FAIL, everything else passes.

- [ ] **Step 3: Build it**

- Date: `d.toLocaleDateString(this.lang(), { weekday: 'short', day: 'numeric', month: 'short' })` with commas removed; fall back as `_clock` does today. Time stays `hm(d)`.
- `#clk` has `role="group"` and an `aria-label` with the time and the long date.
- `_hdrFit()` on a tablet tries three layouts in order: full notice; short notice; short notice and `stack`. Pass one takes the first where the chips end at least 10 px before `#hdr-r` and Nova's pill is visible. If none does, pass two takes the first that only needs the chips to end in time, and the pill hides as today. If even that fails, the notice hides as today. With no notice or no pill, skip what does not apply. Cache on a signature, as `_pxChip` does now, so an unchanged header is not measured again.
- On a phone: the notice always uses `short`; the weather pill drops its label when `offsetWidth > #hchips.clientWidth - 8`, and gets the full text as `aria-label`.
- `general.clock` label: "Show the time and date".

- [ ] **Step 4: Run them to see them pass**

Run: `npm run build && node dev/ux.mjs && node dev/system.mjs && node dev/phone.mjs && node dev/phone-taps.mjs && node dev/nova.mjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/core.js src/phone.js src/pages/system.js src/strings.js dev/ux.mjs dev/system.mjs dev/phone.mjs dist/oriel.js
git commit -m "feat: show the time and date clearly in the header on every page"
```

### Task 2: Devices logic and the plug icon

**Files:**
- Modify: `src/pages/energy-data.js`, `src/util.js` (icon paths)
- Test: `dev/energy-data.mjs`

**Interfaces:**
- Consumes: `rankConsumers(prefs, kwhById, hass, n)`. Pass `Infinity` for all.
- Produces: `sumDevices(rows) -> { kw: number|null, kwh: number|null }`; `fmtPower(kw) -> string`; `isHeatPump(row, hp) -> boolean`; icon `plug`.

- [ ] **Step 1: Write the failing checks**

```js
check('all devices: everything the card could show, biggest first', eq(rankConsumers(prefs, kwh, hass, Infinity).map((x) => x.name), rankConsumers(prefs, kwh, hass, 10).map((x) => x.name)));
check('total: skips missing readings', eq(sumDevices([{ kw: 0.4, kwh: 2 }, { kw: null, kwh: 1 }, { kw: 0.1, kwh: null }]), { kw: 0.5, kwh: 3 }));
check('total: nothing reporting is null, not 0', eq(sumDevices([{ kw: null, kwh: null }]), { kw: null, kwh: null }));
check('power: watts under 1 kW', eq([0, 0.0004, 0.42, 0.9996, 1, 2.345, null].map(fmtPower), ['0 W', '0 W', '420 W', '1.00 kW', '1.00 kW', '2.35 kW', '–']));
check('heat pump: matched by power or energy sensor', isHeatPump({ power: 'sensor.a', energy: 'sensor.b' }, { power: 'sensor.a', today: '' }) && isHeatPump({ power: null, energy: 'sensor.b' }, { power: '', today: 'sensor.b' }) && !isHeatPump({ power: null, energy: 'sensor.c' }, { power: '', today: '' }));
check('icon: plug is drawn', /d="M/.test(icon('plug')));
```

- [ ] **Step 2: Run to see them fail.** Run: `node dev/energy-data.mjs`. Expected: FAIL, functions not exported.
- [ ] **Step 3: Implement the three functions and the icon.** Round to whole watts first, then choose the unit. Sum to 3 decimals, to avoid 0.30000000000000004.
- [ ] **Step 4: Run to see them pass.** Run: `node dev/energy-data.mjs`. Expected: all pass.
- [ ] **Step 5: Commit**

```bash
git add src/pages/energy-data.js src/util.js dev/energy-data.mjs
git commit -m "feat: devices list logic and the missing plug icon"
```

### Task 3: The All devices list

**Files:**
- Modify: `src/pages/energy.js` (`_enConsRows`, `_enConsDraw`, CSS, HTML), `src/phone.js` (`OVERLAYS`, `SHEETS`, sheet CSS 201-203), `src/nav.js` (`OVERLAYS`), `src/strings.js`
- Test: `dev/energy.mjs`, `dev/phone-sheets.mjs`, `dev/overflow.mjs`

**Interfaces:**
- Consumes: Task 2's functions; `E.cons = { prefs, kwh }`.
- Produces: button `#enAllB`; dialog `#enAll` with `.pn`, title `#enAllT`, total `#enAllS`, rows `#enAllL .dv`, close `#enAllX`; `_enAllOpen()`, `_enAllClose()`, `_enAllDraw()`.

- [ ] **Step 1: Write the failing checks**

`dev/energy.mjs`, with the mock Energy settings (4 usable devices). Add `consumers.heat_pump.month` to the config, with a made-up sensor at 174. `MEDIA` is the media plug's `friendly_name` in
`dev/mock.mjs`:
```js
check('All devices: button reads All 4', o.allBtn === 'All 4', o.allBtn);
check('All devices: no button with 3 devices or on the fallback rows', !three.allBtn && !fallback.allBtn);
check('All devices: every device, biggest first, with a total', eq(l.names, ['Heat pump', 'Fridge freezer', 'Washer', MEDIA]) && /kW now · 6\.1 kWh today/.test(l.total), l);
check('All devices: heat pump shows its month', l.rows[0].month === '174 kWh this month', l.rows[0]);
check('All devices: no live reading is a dash', l.noPower === '–', l);
check('All devices: Close, Escape and a tap outside each close it, and focus returns to the button', ways.every((w) => w.closed && w.focus === 'enAllB'), ways);
check('All devices: a row opens its details', more === 'sensor.heatpump_power', more);
check('All devices: power updates while open', after === '900 W', after);
check('All devices: 40 long names scroll, numbers whole', big.scrolls && big.cutNumbers === 0, big);
check('All devices: settings failing or a page change while open gives no error', errs.length === 0 && !leftOpen, errs);
check('plug icon: drawn on a device with no picture of its own', l.plugPath.length > 10);
```
Replace check 75 with "with Energy settings, the button takes the place of the note".
Add to `SHEETS` in `dev/phone-sheets.mjs`:
```js
enAll: { open: async (p) => { await go(p, 'energy'); await sr(p, (r) => r.getElementById('enAllB').click()); }, panel: '#enAll .pn', btn: '#enAllX', swipe: '#enAll .top' },
```
`dev/overflow.mjs`: the open dialog at every tablet size and both text sizes.

- [ ] **Step 2: Run to see them fail.** Run: `npm run build && node dev/energy.mjs; node dev/phone-sheets.mjs`. Expected: new checks FAIL.
- [ ] **Step 3: Implement it**

- Look: as the approved mockup. Panel 820 px wide, at most 720 px high; two columns read down, 58 px rows; one column on a phone. Bars are relative to the biggest device.
- Swipe starts from the top bar only, because the list itself scrolls.
- Strings: "All {n}", "All devices", "{kw} now · {kwh} today", "{n} kWh this month". A missing half of the total is left out.
- `_setPage` away from Energy closes it. If settings stop loading, keep the last list.
- Update rows in place, so scroll position and focus stay.
- Editor help for `energy.consumers.heat_pump.month`: "Shown on the heat pump's row in All devices."

- [ ] **Step 4: Run to see them pass.** Run: `npm run build && node dev/energy.mjs && node dev/phone-sheets.mjs && node dev/overflow.mjs && node dev/auto-rotate.mjs`. Expected: all pass.
- [ ] **Step 5: Commit**

```bash
git add src/pages/energy.js src/phone.js src/nav.js src/strings.js dev/energy.mjs dev/phone-sheets.mjs dev/overflow.mjs dist/oriel.js
git commit -m "feat: list every measured device on the Energy page"
```

### Task 4: Watching logic, settings and editor

**Files:**
- Modify: `src/pages/system-data.js`, `src/config.js` (`system.watch: []`), `src/editor/schema.js`, `src/strings.js`
- Test: `dev/system-data.mjs`, `dev/editor.mjs`

**Interfaces:**
- Produces: `watchRows(list, st) -> [{ name, entity, text, state: 'ok'|'past'|'gone' }]`, where `st(id)` returns the state object or undefined, past-limit rows first, otherwise in the user's order. `needs({ ..., watch: rows })` adds one line per `past` row after low batteries: `name + ' ' + text`.

- [ ] **Step 1: Write the failing checks**

```js
const W = (v, o = {}) => watchRows([{ name: 'Salt', entity: 'sensor.s', ...o }], () => (v === undefined ? undefined : { state: v, attributes: { unit_of_measurement: '%', friendly_name: 'Softener salt' } }))[0];
check('watch: below', W('19', { below: 20 }).state === 'past' && W('20', { below: 20 }).state === 'ok');
check('watch: above', W('91', { above: 90 }).state === 'past' && W('90', { above: 90 }).state === 'ok');
check('watch: both limits, and none', W('5', { below: 10, above: 90 }).state === 'past' && W('95', { below: 10, above: 90 }).state === 'past' && W('5').state === 'ok');
check('watch: text limits, 0 and negatives', W('9', { below: '20' }).state === 'past' && W('-1', { below: 0 }).state === 'past' && W('-1', { below: '' }).state === 'ok');
check('watch: not reporting', ['unavailable', 'unknown', 'full', undefined].every((v) => W(v, { below: 20 }).state === 'gone' && W(v).text === 'Not reporting'));
check('watch: value with its unit, name from the entity', W('61.0').text === '61%' && W('61', { name: '' }).name === 'Softener salt');
check('watch: past first, then the order given', eq(order, ['C', 'A', 'B']));
check('watch: no entity is skipped', watchRows([{ name: 'x' }], () => undefined).length === 0);
check('watch: headline', eq(needs({ low: [['TV remote', 9]], watch: [W('12', { below: 20 }), W('unavailable', { below: 20 })] }).slice(-1), ['Salt 12%']));
```
`dev/editor.mjs`: the System section has a "Things to watch" list with name, entity, below and above. Adding an item saves `system.watch: [{ entity, below: 20 }]`, and negative numbers are accepted.

- [ ] **Step 2: Run to see them fail.** Run: `node dev/system-data.mjs; npm run build && node dev/editor.mjs`. Expected: new checks FAIL.
- [ ] **Step 3: Implement it.** Numbers up to 2 decimals with trailing zeros dropped. "%" and "°" units join the number; others take a space. Labels: "Things to watch", "Warn below", "Warn above".
- [ ] **Step 4: Run to see them pass.** Same commands. Expected: all pass.
- [ ] **Step 5: Commit**

```bash
git add src/pages/system-data.js src/config.js src/editor/schema.js src/strings.js dev/system-data.mjs dev/editor.mjs dist/oriel.js
git commit -m "feat: settings and logic for things to watch"
```

### Task 5: The Watching list on System

**Files:**
- Modify: `src/pages/system.js` (HTML after `#syBat`, CSS, `_syPack`, `_syMore`, `update`)
- Test: `dev/system.mjs`, `dev/overflow.mjs`

**Interfaces:**
- Consumes: `watchRows`, `needs({ watch })`.
- Produces: `#syWat` with heading and rows; `_syMore(show, kind)` where `kind` is `'things'` (default) or `'watch'`.

- [ ] **Step 1: Write the failing checks**

```js
check('Watching: hidden with nothing set', none.shown === false);
check('Watching: values show when all is fine, headline says All good', fine.rows.length === 4 && fine.warn === 0 && fine.head === 'All good', fine);
check('Watching: past its limit is amber, first, and in the headline', past.rows[0] === 'Softener salt 12%' && past.warn === 1 && past.head === '1 thing needs you' && past.sub === 'Softener salt 12%', past);
check('Watching: not reporting is grey and not counted', gone.text === 'Not reporting' && gone.head === 'All good', gone);
check('Watching: six on a tablet shows four and +2 more, which opens the full list', six.rows.length === 4 && six.more === '+2 more' && six.list.length === 6, six);
check('Watching: a phone shows all six', phone.rows.length === 6 && !phone.more, phone);
check('Watching: a row opens its details, from the list too', opened.every((x) => x === 'sensor.example_salt'), opened);
```
`dev/overflow.mjs`: five low batteries, six watched items and the debug panel together, at every tablet size and both text sizes. The column ends inside the page, "+N more" can be reached, and the version line stays visible.

- [ ] **Step 2: Run to see them fail.** Run: `npm run build && node dev/system.mjs; node dev/overflow.mjs`. Expected: new checks FAIL.
- [ ] **Step 3: Implement it.** `_syPack` first shows up to four, then removes one row at a time while the right column runs past 776 px, down to just "+N more" ("Watching · N" as a single row). Rebuild rows only when their text changes.
- [ ] **Step 4: Run to see them pass.** Same commands. Expected: all pass.
- [ ] **Step 5: Commit**

```bash
git add src/pages/system.js dev/system.mjs dev/overflow.mjs dist/oriel.js
git commit -m "feat: show watched sensors on the System page"
```

### Task 6: Docs, baseline, full checks and review

**Files:**
- Modify: `docs/configuration.md` (`clock`, `consumers`, new `system.watch`), `docs/features.md` (System, Energy, phone header), `docs/example.yaml`, `README.md` (page table), `CHANGELOG.md` (0.19.0), `dev/tablet-geometry.mjs`, `dev/baseline/oriel-0.6.4.js`

- [ ] **Step 1: Write the docs.** Changelog, under 0.19.0. Added: All devices, Watching. Changed: the time and date in the header, the phone's shorter weather pill. Fixed: heat pump this month, plug icon. Example names are fictional.
- [ ] **Step 2: Check the tablet guard.** Run: `node dev/tablet-geometry.mjs`. Expected: it fails, and lists only the header and the Big consumers heading. Anything else is a bug to fix, not a new baseline. Then copy the bundle over the baseline and add "in 0.19.0 (the time and date replace the clock pill)" to the comment.
- [ ] **Step 3: Compare with the mockups.** Render both pages, the header and the phone with made-up data, and look at them beside the approved mockups, in a dark and a light theme.
- [ ] **Step 4: Run everything.** Run: `npm test`. Expected: exit 0, all 35 checks pass. Then scan the branch's added lines for personal data.
- [ ] **Step 5: Commit**

```bash
git add docs/configuration.md docs/features.md docs/example.yaml README.md CHANGELOG.md dev/tablet-geometry.mjs dev/baseline/oriel-0.6.4.js
git commit -m "docs: devices list, watching and the clock"
```
- [ ] **Step 6: One review** of these commits by a fresh agent, then one round of fixes, each with a check that failed first.
