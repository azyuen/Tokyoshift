# Animated NOS exhaust review (R829 baseline)

## Changes
- One 320 × 16 RGBA atlas (20 KiB of raw pixels), eight irregular pixel-art frames,
  10 Hz flicker, ~180 ms ignition overshoot, sparse baked sparks, 140 ms fade.
- Uses live telemetry `nosActive` only; no new gameplay state, random numbers,
  timing/physics rules, save fields, or NOS entitlement changes.
- One hidden Phaser image per visible exhaust outlet; positions follow the body
  every render frame. Four-wide images are sorted in the same track container as
  cars and therefore share perspective/zoom and lane depth. Two-lane AI now
  gets the same visual as the player. Kids inherits the same renderer.
- Effects are cleared at results, coaching completion, and scene shutdown
  (Phaser owns the display objects); no emitters, filters or recurring timers.

## Artwork audit
Inspected the rear/side silhouettes of all 72 distinct stock/hero/LBWK body
PNGs in the current roster (121 car IDs including aliases). The anchor table is
keyed by the exact body filename, not the car ID. The coordinates are measured
on the original untrimmed canvas, including the 1166/1250/1300/1350-pixel
templates. Stock paint overlays do not change the anchor. Where a tailpipe is
not drawn, the marked inferred location uses the lower rear silhouette; the
787B's side outlet is also an interpretation of the drawn side opening.
Side-on art frequently hides the far-side port; a second flame is not invented
for those assets. The renderer supports any number of distinct anchors per
body (tested with two). Legacy selectable body kits are disabled by
`visualMods.js`; the active hero and Liberty Walk bodies have separate
calibration. Unknown future art emits no flame until calibrated.

## Verification
- Source-space anchor marker review of all 72 bodies; visual composite preview
  of atlas frames and representative stock, hero and LBWK artwork.
- Node regression checks: all IDs and coordinates in PNG bounds, shared aliases,
  10 Hz frame changes, burst and fade, origin transforms, separate outlets,
  scene inheritance and four-lane camera ownership. Existing Kids/AI, pro NOS,
  race timing, save and startup tests run alongside the new test.
- Two older garage UI assertions in `nos-equipment-audit-20261110.mjs` fail
  identically on untouched R829; not addressed in this visual-only branch.
- Local Chromium executable was unavailable; no physical iPhone XR/iPad Pro
  9.7 or WebKit performance measurement was possible. The small shared atlas
  and fixed image count are design-level safeguards, not a device FPS claim.

## Before deployment
Run the existing mobile browser smoke checks and visually drive an NOS-equipped
stock car, LBWK and hero car in two-lane and four-wide racing on target iOS
hardware. Confirm fade, alignment and no residual image on results/exit. Review
inferred outlets if particular models need more accurate source artwork.
Release build/version/cache metadata should be advanced only when deploying.

## Shot-level visual styles (follow-up to R830)
The effect now reads the already-constructed live vehicle's nitrous power
for the player, two-lane rival and each four-lane runner (Kids inherits the
same path). The 35 / 50 / 75 hp workshop shots map to Level 1 / 2 / 3, with
nearest-tier thresholds for nonstandard power. Zero power skips effect allocation.
Professional shot-count caps do not change the flame unless NOS is prohibited.
The existing factory 75 hp Liberty Walk configuration uses Level 3.

| Shot | Relative length | Relative width | Animation |
| --- | ---: | ---: | --- |
| 35 hp | 75% | 85% | Gentle, restrained spark |
| 50 hp | 100% | 100% | Exact R830 frames and envelope |
| 75 hp | 135% | 120% | Stronger violet edges, turbulence, sparks and ignition |

One shared 320 × 48 atlas (60 KiB raw RGBA) contains all 24 frames; each
effect still uses one sprite per outlet, 10 Hz animation and 140 ms fade.
An offline atlas pixel comparison confirmed the Level 2 frames match R830
exactly. 48 targeted automated tests passed, including all nine shot/bottle
combinations, factory / legacy NOS, pro caps and disabled NOS, per-level
frame/scale checks, prior race/HUD/AI/cloud and save regressions.
No changes to vehicle physics, purchases, or save schema. Physical older-iOS
performance and live in-game visual testing remain to be done.
