# Oriel: Proxmox updates and restart, and the Nova Yes button

Date: 2026-12-23. Status: approved 2026-12-23. Mockups: `2026-12-23-oriel-proxmox-mockups.png`.

## Intent and why

Oriel is becoming the main dashboard for people who used to keep a second one. Two things ship together:

1. **Proxmox.** Someone whose home runs on a Proxmox host can see that updates are waiting, install them and
   restart the host from Oriel, without opening another dashboard. Anyone with a Proxmox integration can use
   it. It is off until turned on.
2. **The Nova Yes button.** Nova 10.0.0 removed the action `nova.suggestion_accept`, so Yes on a suggestion
   fails there. It has to work on both older and newer Nova.

## Goals

- See at a glance that host updates or a restart are waiting, from any page.
- Install and restart in two taps, never one.
- Works with Home Assistant's own `proxmoxve` and with the HACS integration Proxmox Extended Sensors
  (`proxmox_sensors`), with auto-detect for both.
- With Proxmox off, Oriel looks and behaves exactly as it does today.

## Non-goals

- Containers, virtual machines, storage, temperatures, backups. No start or stop buttons for them.
- Installing updates by Oriel itself (see Constraints).
- More than one Proxmox host. The first version watches one.
- Any change to Nova.

## Anti-goals (a failure even if it works)

- Saying "None" when the update check is failing.
- A single tap, or a tap meant for something else, restarting the host.
- The Proxmox notice hiding another part of the header.

## Constraints

- **Neither integration can install host updates.** Both only report them. Install therefore runs a script
  the user picks. With no script picked there is no Install button.
- **Neither integration reports that a restart is needed.** That comes from a binary sensor the user picks.
- **A restart from the integration's own button needs power permission** on its Proxmox login. A refused call
  must show as an error, not as success.
- Public project: no personal data or real entity IDs in code, tests, docs or examples.
- Every setting is optional. A missing or unavailable entity never throws.
- Colours, spacing and buttons come from Oriel's existing theme variables and classes, in every theme.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| 1 | **A card on the System page, plus a header notice (picked)** | Little to set up, and it fits a page that already answers "is everything OK?". No container detail. |
| 2 | Its own Proxmox page | Shows much more, but repeats a dashboard Extended Sensors already has, and puts stop buttons on a shared tablet. |
| 3 | A general "sensor plus script" alert | Fits anything, but every user sets it up by hand and Oriel cannot tell "no updates" from "can't check". |

Option 1 was picked because it covers what was asked for with the least set-up. A page can be added later.

## Design: Proxmox

### Settings (`system.proxmox`)

| Key | Type | What it does |
|---|---|---|
| `enabled` | true or false | Default `false`. Off: no card, no notice, nothing counted. |
| `updates` | sensor or update entity | How many updates wait, or an update entity that is on when some do. |
| `install_script` | script | Runs when Install is confirmed. |
| `install_text` | text | Replaces the text in the Install question. |
| `restart_needed` | binary sensor | On when the host needs a restart. |
| `restart` | button or script | Pressed or run when Restart is confirmed. |
| `restart_text` | text | Replaces the text in the Restart question. |

In the editor the other fields show only while `enabled` is on.

**Auto-detect** uses the integration name and translation key that Home Assistant gives for each entity, not
the entity's name, so it works in any language:

| | Extended Sensors | Home Assistant's own |
|---|---|---|
| `updates` | the `node_updates` sensor | the integration's update entity |
| `restart` | the `node_reboot` button | the restart button on the same device as that update entity |

With more than one host, a suggestion is offered but not ticked. The script and `restart_needed` are never
guessed.

### The card

It sits at the bottom of the left column, under Host, which shrinks to its own height. On a phone it comes
straight after the headline, above the drawing. It is not added to the drawing.

| State | Host updates row | Restart row | Buttons |
|---|---|---|---|
| Nothing to do | None | No | none |
| Updates waiting | "9 waiting" in amber ("Waiting" for an update entity, which gives no count) | No | Install updates |
| Restart needed | None | Yes, in amber | Restart host |
| Both | as above | as above | both |
| Can't check | "Can't check" in amber, with a line saying the Proxmox login may lack permission | as its sensor says | no Install |
| Just pressed | unchanged | unchanged | that button is disabled for 60 seconds, and while its script is running |

- **Can't check** means the `updates` entity is missing, unavailable, unknown or not a number. Extended
  Sensors reports `unknown` when its check fails. Its `available: false` only means "no updates", so it is
  not used.
- A row whose setting is empty is not shown.
- If `restart` is set but `restart_needed` is not, the Restart host button always shows, with no row. Without
  this, people using only an integration could never restart.
- An unavailable `restart_needed` shows a dash and does not count as needing a restart.

### The question before acting

It uses the same dialog style as Oriel's lockdown question: Cancel has the focus, and a tap in the first
400 ms is ignored. On a phone it is a bottom sheet with Confirm set apart from Cancel. Default texts:

- **Install Proxmox updates?** "This runs your install script on the host."
- **Restart the Proxmox host?** "Everything running on it stops for a few minutes. That includes Home
  Assistant if it runs there."

After a confirmed press, a short message says it has started. Oriel does not claim it has finished: the rows
change when the sensors do. If Home Assistant refuses the call, the message says why.

### The headline and the header notice

- The headline counts updates waiting, a restart needed and "can't check" as one item each.
- If `updates` is an update entity, it is left out of Home Assistant's own "Updates waiting" count, so it is
  not counted twice.
- The notice is an amber chip after the people chips: "Proxmox · 9 updates", or "Proxmox · restart needed"
  when only that is waiting. Tapping it opens System. It does not show for "can't check".
- On a phone it comes first, because the chips scroll sideways and it would otherwise be off screen.
- The Nova pill hides itself when the header runs out of room. If the full notice would cause that, the
  notice shortens to its icon and number, and keeps its full text as the accessible name.

## Design: the Nova Yes button

- If Home Assistant still has `nova.suggestion_accept`, nothing changes.
- If not, the button reads **Review** and opens Nova's Needs you page (`/nova/needs-you`), where the
  suggestion can be added. Oriel shows no "approved" message, because nothing has been approved yet.
- Someone who is not an admin sees the existing "Ask an admin to approve this".
- No keeps using `nova.suggestion_dismiss`, which both versions have.

## Checks

New behaviour gets a failing check first, in the existing scripts:

- `dev/system-data.mjs`: reading the updates entity in every state in the table, the headline items, no double count.
- `dev/system.mjs`: each card state, both questions, the exact call sent, Cancel sends nothing, a refused call
  shows an error, the button's 60 second pause, Proxmox off leaves the page unchanged.
- `dev/editor.mjs`: auto-detect for both integrations, two hosts, neither installed.
- `dev/nova.mjs`: Yes with and without `suggestion_accept`, admin and not admin.
- Phone, overflow, contrast and tablet layout checks, including the fullest left column (four Host rows, the
  Home Assistant card at its tallest, both Proxmox buttons) and the longest header.

The full `npm test` must pass. No check presses a real button or runs a real script.

## Documentation and release

`docs/configuration.md`, `docs/features.md`, `docs/example.yaml` and `CHANGELOG.md` are updated. The docs say
plainly that Install needs the user's own script. It ships as one release, 0.19.0, only after the owner's yes.

## Decided while writing, not in the mockups

1. Restart host always shows when no `restart_needed` sensor is set.
2. The notice shortens when the header is tight.
3. The Nova button reads Review instead of Yes on Nova 10.0.0 and later.
4. One Proxmox host in this version.
5. The two buttons pause for 60 seconds after a press.

## Left to the builder

Names of internal functions, exact string keys, the notice's icon, and how the left column gives way if it
runs out of height, as long as nothing overlaps and both buttons stay reachable.
