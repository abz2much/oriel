# Oriel: all devices, things to watch, and a clock you can spot

Date: 2026-12-23. Status: approved 2026-12-23. The look of parts 1 and 2 is
approved, and option 2 is picked for part 3.
Ships in 0.19.0 with the Proxmox card (`2026-12-23-oriel-proxmox-design.md`).

## Intent and why

Oriel is replacing people's older dashboards. The owner compared one with Oriel, page by page. Two useful
things were missing, and the time and date were hard to spot. Doing all three now avoids a second release.

## Goals

- See what every measured device uses now and has used today, with no set-up.
- Keep an eye on any sensor (softener salt, a filter, a health score) and be told only when it passes a limit.
- Read the time and date at a glance, on every page.

## Non-goals

- Costs per device, history charts, or switching devices on and off.
- Notifications. Watching only shows on the System page.
- Heat pump efficiency, whole-house light switches, mop washing and people's addresses.

## Anti-goals (a failure even if it works)

- Counting the same energy twice in the total.
- Showing 0 when a device or sensor is not reporting.
- A pill or notice pushing the time off the screen.

## Constraints

- Works for any user: sensors come from settings or from Home Assistant, never from names in the code.
- With nothing watched and three devices or fewer, Energy and System look as they do today, apart from the clock.
- Existing theme colours only, in all thirteen themes. A missing entity never throws.

## Part 1: all devices, on Energy

**Approaches.** A button opening a list (picked): no set-up, and the card stays as it is. A new page: more
room, but one more item in the menu for something looked at now and then. A longer card: no space on a tablet.

- The Big consumers card gets an "All N" button in place of its "From Energy" text. It shows only when Home
  Assistant's Energy settings list more devices than the card's three.
- It opens a dialog on a tablet (two columns, read down) and a bottom sheet on a phone (one column).
- It lists the same devices as the card would, by the same rules: no home batteries, and no device already
  counted inside another. Biggest use today comes first.
- Each row has an icon, the name, power now, energy today and a bar. Tapping it opens the device's details.
- Power is in watts below 1 kW and in kW from there. A dash means no live reading.
- The line under the title adds up the readings there are: "0.68 kW now · 15.6 kWh today".
- Power updates live. Energy today updates every 5 minutes, as on the card.
- It closes with Close, Escape, a tap outside, or a swipe down on a phone.

**Fix: heat pump this month.** `energy.consumers.heat_pump.month` can be set today but is never shown. The
device whose power or energy sensor matches the heat pump settings gets a small line, "174 kWh this month".
The editor's label says it shows in the All devices list.

**Plug icon: no fix needed.** The Energy page already has its own plug drawing. An earlier version of this design said it was missing; that was a mistake.

## Part 2: watching, on System

**Approaches.** A list of sensors with limits (picked): one small feature covers salt, filters, scores and more.
A water softener card: only suits people who own one. Alerts on Home: easier to see, but they crowd a page that
is already full.

### Settings (`system.watch`, a list)

| Key | Type | What it does |
|---|---|---|
| `name` | text | Label. Empty uses the entity's own name. |
| `entity` | sensor, number or input_number | The value to watch. |
| `below` | number | Needs you when the value is under this. |
| `above` | number | Needs you when the value is over this. |

Both limits are optional. With neither, the value just shows. A value exactly on a limit is fine.

### What shows

- A "Watching" list under Batteries. Hidden when the list is empty.
- Values always show, with their unit. Items past a limit come first, in amber.
- Each one past its limit counts in the headline as one item, such as "Softener salt 12%", after low batteries.
- Missing, unavailable or not a number: "Not reporting", in grey, and not counted. This matches how Oriel treats
  other unavailable entities.
- A tablet shows up to four, then "+N more", which opens the full list. It shows fewer if the column is short of
  room, but always keeps "+N more". A phone shows them all.
- Tapping an item opens its details.

## Part 3: the time and date

**Today.** The time is 14 px in a pill that looks like the weather and people pills. The date is small, faint and
only on Home. On a phone, 0.19.0's Proxmox notice comes first and pushes the clock out of view.

**Approaches.** Mockups of all three were shown on 2026-12-23.

| | Approach | Trade-off |
|---|---|---|
| 1 | Big on Home (70 px), in the header elsewhere | Easiest to read from far away. The time moves between Home and the other pages. |
| 2 | **In the header on every page (picked)** | Always in the same place. The header gets fuller. |
| 3 | Above the menu | No crowding, but the space is narrow, so the time is smaller. |

### Tablet

- The clock pill goes. The time and date come first in the header, on every page, as plain text with no pill:
  "10:45" at 34 px and "Wed 23 Dec" at 17 px, both in the full text colour.
- The date is short, in the user's language and its usual order. The time stays 24-hour, as today.
- The greeting and long date on Home stay as they are.
- When the header is short of room, things give way in this order: the Proxmox notice shortens to its icon and
  number (as now), then the date moves under the time and the time drops to 28 px, then the Nova pill hides (as
  now). The time never hides and never overlaps anything.

### Phone

- The time (25 px) with the date under it (12.5 px) stays fixed at the top left on every page. The pills scroll
  beside it.
- The Proxmox notice still comes first in that row, always as its icon and number, so it fits. Its full text
  stays as its accessible name.

### Setting

`general.clock` stays, on by default. It now covers the date too. Off hides both, on tablet and phone.

## Checks

Each gets a failing check first, in the existing scripts:

- `dev/energy-data.mjs`: the full list, its order, what it leaves out, and totals with missing readings.
- `dev/energy.mjs`: button shown and hidden, opening, every way of closing, the month line, the plug icon.
- `dev/system-data.mjs`: below, above, both, neither, exactly on the limit, not reporting, the headline.
- `dev/system.mjs`: the list, amber first, "+N more", and nothing shown when empty.
- `dev/editor.mjs`: the new fields. `dev/phone-sheets.mjs`: the devices sheet.
- `dev/ux.mjs` and `dev/phone.mjs`: time and date on every page, the setting off, and the clock in view on a phone
  with the notice showing.
- The header at its fullest: long names, a long place name, the Proxmox notice and Nova napping. Nothing overlaps.
- Overflow, contrast and tablet layout, with the fullest right column: low batteries, watching and debug.

The full `npm test` must pass.

## Documentation

`docs/configuration.md`, `docs/features.md`, `docs/example.yaml` and `CHANGELOG.md`, all under 0.19.0.

## Decided while writing, not in the mockups

1. The button is hidden with three devices or fewer.
2. Watts below 1 kW.
3. A value exactly on its limit is fine.
4. Four items on a tablet, then "+N more".
5. The order in which the header gives way.
6. On a phone the Proxmox notice is always short.

## Left to the builder

Internal names, string keys, the plug drawing, and reuse of the existing dialog and list code.
