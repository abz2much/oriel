# Oriel: choose the card that shows live camera video

Date: 2026-12-20. Status: draft for approval.

## Intent and why

Oriel shows live camera video in two places: the camera pop-up on Home (for example a doorbell press)
and the featured camera on the Security page. Both hard-code the card: AlexxIT's
`custom:webrtc-camera` when it is installed, otherwise HA's `picture-entity` in live mode.

That causes two problems for users today:

1. **Sound on ring.** The WebRTC card's defaults are `media: video,audio` and `muted: false`, so a
   doorbell pop-up on a wall tablet starts streaming with sound, unasked.
2. **No choice of card.** A user whose camera has a better card (for example a brand card with a
   live bar, talk, battery-aware stopping or a portrait picture) can't use it in Oriel. The 16:9
   box also crops or letterboxes portrait cameras such as doorbells.

The owner wants this built properly, not patched: Oriel should host whatever live card the user
chooses, start quiet by default, and size the frame to the picture. The first real test is a
doorbell pop-up using a brand camera card that starts muted and has Talk and Mute in its own bar.

## Goals

- A user can pick the Lovelace card Oriel uses for live video, once for all cameras, with an
  optional override per camera.
- With no setting, behaviour is today's, except the WebRTC card starts muted.
- The live frame follows the hosted card's own height (portrait stays portrait), capped to the
  screen, on the tablet pop-up, the phone sheet and the Security page.
- Talk and Mute come from the chosen card's own controls; Oriel adds no buttons for them.

## Non-goals

- No Talk, Mute or Record buttons in Oriel itself.
- No new camera discovery or brand detection.
- No change to snapshots, the event strip or anything else on the Security page.
- No change to how pop-ups are triggered (the flag entity stays the trigger).

## Anti-goals (a failure even if it works)

- Oriel becoming aware of a camera brand or a card's private options (no `if card is X`).
- Sound blasting out when the bell rings.
- Oriel closing a pop-up, or stopping a chosen card's live video, while its flag is still on.
- A broken or missing card throwing, blanking the page or breaking the idle clock.

## Constraints

- Public project: no personal data, names, camera or area names, or the owner's entity IDs in code,
  docs, tests or examples. Defaults are empty or generic.
- Every setting is optional. A missing card type, a bad config or an unavailable camera shows the
  existing neutral message (`S.camera_unavailable` / `S.live_unavailable`) and never throws.
- `npm test` (`dev/check.mjs`) must pass in full, including the phone pop-up checks, the tablet
  layout match against the 0.6.4 bundle, overflow and UX checks. New behaviour gets checks there.
- No remote script or font. Cards are created only through HA's `loadCardHelpers().createCardElement`.
- UI change: a mockup is shown and approved before building (this document carries text mockups).
- Release only after the owner's yes, through the oriel-release skill and workflow.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Oriel hosts a card the user chooses (a Lovelace card config), filling in the camera | Works with any card, present or future; Oriel stays brand-neutral. Needs a YAML field in the editor and a frame that sizes to unknown cards. |
| B | Oriel detects known cards and maps its own options onto each | Friendlier for a few cards, but makes Oriel brand-aware and breaks when a card changes. Rejected (anti-goal). |
| **C (picked, with A)** | Keep today's choice but pass `muted: true` to the WebRTC card | Fixes the sound blast for everyone with no setup. Alone it gives no choice of card, so it is the default under A. |

The owner picked A plus C.

## Decided

### 1. The setting

- One Oriel-wide setting, `live_card`: a Lovelace card config object (any `type`, any options).
- An optional `live_card` on each `home.camera_popups[]` item and each `security.cameras[]` item
  overrides the Oriel-wide one for that camera.
- Oriel sets `entity` to the camera on a copy of the config, always (the camera comes from the
  pop-up or camera item, never from `live_card`). A card that wants its camera under another key
  is out of scope for this version.
- Resolution order: the camera item's `live_card`, else the Oriel-wide `live_card`, else today's
  choice: `custom:webrtc-camera` with `muted: true` if installed, else `picture-entity` live with
  name and state hidden.
- `live_card` with no `type` counts as not set.

Example (fictional entities):

```yaml
general:
  live_card:
    type: custom:example-camera-card
    auto_live: timed
    picture: auto
home:
  camera_popups:
    - flag: input_boolean.doorbell_ringing
      camera: camera.front_door
      title: Front door
security:
  cameras:
    - camera: camera.garden
      live_card:            # this camera only
        type: picture-entity
        camera_view: live
```

### 2. One shared helper

Both `_showCam` (core.js) and `_scPlay` (pages/security.js) call one helper that resolves the
config, creates the card, and returns it or throws. The two call sites keep their own messages,
timers and cleanup.

### 3. Who owns the timer

- Default card (no `live_card`): Security keeps `security.live_seconds` as today.
- A chosen card: Oriel does not stop it on a timer; the card runs its own (for example its own
  `live_seconds`). Oriel still removes it on Stop, page leave, tab hidden and pop-up close, as today.

### 4. The frame

- Pop-up (tablet): the fixed 349 px feed height goes. The frame is as wide as the pop-up and as
  tall as the card wants, capped so the whole pop-up fits the screen (header and caption included).
  A portrait card makes a taller, narrower pop-up rather than a letterboxed one.
- Phone sheet: the 16:9 `aspect-ratio` goes; same cap rule (today's 56vh is the starting cap).
- Two modes. The default card (no `live_card`) keeps today's fixed 16:9 box everywhere, because the
  default must not change. A chosen card is measured: the frame takes the card's own height. A card
  with no height of its own (one that fills whatever box it gets, or has none until the stream
  connects) gets the 16:9 box. *(Builder-check call.)*
- Security featured camera: the box and the tiles around it keep their fixed size and position (no
  Security layout change, per the non-goals). A chosen card is fitted inside the box without
  cropping: centred, with bars at the sides for portrait or above and below for wide. Same on the
  phone's Security page. *(Builder-check call.)*
- Security overlays: today, while live, Oriel's name (top left), tag (top right), time (bottom left)
  and Stop button (bottom right) sit on top of the live card (`.scL`, `.scTag`, `.scTm` at z-index 3,
  `.scBt` at 4). A chosen card's own controls usually run along its bottom edge, so they would sit
  under Oriel's time and Stop. While a chosen card is live, Oriel hides the time and tag and moves its
  Stop to the top right; the name stays top left. The default card keeps today's overlays.
  *(UI-check call.)*
- Resizing: the frame starts as the 16:9 box and changes size once the card has a height. No
  animation for the size change (animating height causes jank, and the change happens once per
  opening). *(UI-check call.)*
- The existing 0.6.4 layout match doesn't measure the pop-up, so new checks must measure it: the
  default card's box is unchanged, and a fake portrait card and a fake fill-the-box card size as above.

```
Today (tablet pop-up)                 After, portrait card
┌──────────────── 620 ────────────┐   ┌────────── ≤620 ─────────┐
│▓▓▓▓▓▓▓▓▓ 16:9, 349 px ▓▓▓▓▓▓▓▓▓▓│   │                         │
│▓▓▓▓▓  doorbell cropped  ▓▓▓▓▓▓▓▓│   │   picture at its own    │
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│   │   shape, capped to the  │
├─────────────────────────────────┤   │   screen height         │
│ Front door            Dismiss   │   │ [Stop][Mute][Talk] ←card│
└─────────────────────────────────┘   ├─────────────────────────┤
                                      │ Front door      Dismiss │
                                      └─────────────────────────┘
```

### 5. When the pop-up closes

Unchanged: the flag that opens a pop-up closes it when it turns off, or Dismiss closes it sooner.
Oriel adds no hold or timer of its own. How long the pop-up stays up is set by the user's own flag
(for example, how long their automation keeps it on). The pop-up removes the live card when it
closes, as today.

### 6. What the user sees in each state

| Place | Loading | Empty (no setting) | Error | Working | Partial |
|---|---|---|---|---|---|
| Pop-up | The frame at 16:9 with `S.starting` until the card exists (today it is a blank black box) | Today's card, WebRTC muted | `S.camera_unavailable` in the frame; title and Dismiss still work | The card at its own shape; its own controls | Camera unavailable: the card's own unavailable view, inside the frame |
| Security live | `S.starting`, as today | Today's card and overlays | `S.live_unavailable`, as today; Stop returns to the snapshot | The card fitted in the box; Stop at top right | As pop-up |
| Phone sheet | As pop-up | As today | As pop-up | The card at its own shape, capped | As pop-up |

`S.starting` and both error messages already exist in `strings.js`; no new strings.

### 7. Editor

`live_card` appears as a YAML box (HA's object selector) for the Oriel-wide setting and inside
each pop-up and Security camera item. Oriel's editor and its test fake (`fake-ha-form`) have no
object selector yet; both get one.

### 8. Unchanged

Phone sheet registration, the idle clock's rule (no clock while a pop-up shows), `_dismissed` per
flag, hass passed to the live card on every update, cleanup on page hide or tab hidden.

## Left to the builder

- Which config section holds the Oriel-wide `live_card` (`general` is proposed), and its label and
  help text in `strings.js`.
- How the frame measures the card (CSS only, or a ResizeObserver) and the exact screen cap, as long
  as it meets section 4 and every layout check.
- Harness checks: resolution order, `entity` filled in, the muted WebRTC default, a card that fails
  to load, portrait sizing on tablet and phone.
- Proof before release: the harness fakes cards, so done includes a live check on the owner's
  Home Assistant with the owner's brand camera card in the doorbell pop-up (portrait sizing, starts
  muted, Talk and Mute work, closes when the flag turns off and on Dismiss). Changing the owner's dashboard config for it needs
  the owner's yes first. The public docs stay brand-neutral.
- Docs: the example should show the chosen card's own header and name turned off where the card
  allows it, since Oriel's pop-up caption already shows the title.
- Docs: `docs/configuration.md` and `docs/features.md` entries, and a CHANGELOG line.
