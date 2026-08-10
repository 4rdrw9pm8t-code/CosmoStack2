# crane-swing

> **Status**: Designed (retrofit) — pending independent `/design-review`
> **Author**: founder + agents (systems-designer, creative-director, gameplay-programmer, qa-lead)
> **Last Updated**: 2026-08-10
> **Implements Pillar**: P1 Tek Dokunuş Ustalığı (primary) · P2 Cozy Kaos · P4 Evden Yıldızlara
> **Creative Director Review (CD-GDD-ALIGN)**: APPROVED 2026-08-10 — anchor feeling "the held breath" (gerginlik → sallanma → dengede durma → rahatlama)
> **Review mode**: full (systems-designer, creative-director, gameplay-programmer, qa-lead consulted)

## Overview

Crane-swing is the single beating decision of *Galactic Stack: Chaos Cargo*: a robotic
claw dangles the next room module on a tractor-beam, and the module *sways* — a live
pendulum whose amplitude and speed climb with every floor you've built. Mechanically it
is the timing/physics layer that turns "drop a block" into a readable arc of risk: the
player watches the swing rise, reads its rhythm, and picks one moment to tap and release.
That single tap is the whole game — a commitment fired into a moving target. Land it clean
and the module snaps home in satisfying alignment (relief, flow, keep climbing); mistime it
and the drop bites (a floor shaved off, a wobble, a sting). It exists because a static drop
is a coin-flip, but a *swing* is a conversation: it builds tension you can feel, hands you
agency at the exact instant you choose, and makes a perfect run feel earned rather than
random — the pendulum, not the dice.

## Player Fantasy

**Emotional target** — the tight, repeatable pulse the founder named exactly:
*gerginlik → sallanma → dengede durma → rahatlama* (tension → swing → balance → relief).
Tension winds up as the module swings wider and faster; you commit on the tap; you either
land in balance (a warm exhale of relief and flow) or take a sharp sting on a bad drop.
That loop *is* the "one more run" engine: relief is only sweet because tension preceded it,
and the sting is only bearable because the next swing is already rising. We are not selling
difficulty; we are selling the held breath and its release, over and over, in ~45 seconds.

**Anchor framing: "The held breath."** The swing *is* the inhale, the tap *is* the catch,
the clean landing *is* the exhale. It carries all four feeling-words in one motion and
centers **relief** as the emotional product rather than mere precision. Supporting metaphors
(for tutorial copy / juice tuning, not the north star): *the metronome you must beat*
(rhythm/skill) and *the tightrope* (balance/stakes).

**Voice/tone.** Cozy-but-chaotic. The tower is a warm, living home climbing to the stars;
the swinging cargo is the absurd, wobbly guest that won't stand still. Encouraging friend,
not drill sergeant: "breathe… now" over "REACT FASTER". Warm on success, gentle-but-honest
on failure; the sting should sting, then wink.

**Pillar ties.** P1: the swing is the *entire* decision surface (*ne zaman bırakırım?*),
made visible and rhythmic so difficulty tracks the player's eye and nerve, not RNG. P2: the
rising amplitude/speed is *predictable chaos* swaying against the cozy tower. P3 (juice):
relief is *delivered* — the perfect drop must land in sound + light + haptic snap; the swing
builds tension, the juice pays it out.

## Detailed Design

### Core Rules

1. **Anchor & center.** The active module hangs from the robotic claw at `y = HANG_TOP_Y (168)`.
   Its horizontal rest center is the screen midline `center = W/2 = 240`. All swing offsets are
   measured from this center.
2. **Swing composition.** The module's x each frame is the sum of four terms:
   `x = W/2 + swing + typeSway + jolt`, where `swing = amplitude(floor) * sin(phase)` (primary
   sinusoid), `typeSway = type.swayFn(phase)` (secondary cargo sway, owned by cargo-types; `0`
   for metal/blackhole/fragile), and `jolt` (meteor spring displacement, `0` when undisturbed).
3. **Phase advance.** `phase += swingSpeed(floor, type) * dt` every AIMING frame. `phase` is
   seeded-random at spawn (`rng()*2π`) so the entry point varies, but the motion is fully
   deterministic thereafter (P1/P2: predictable chaos).
4. **Difficulty scaling.** Both amplitude and speed grow with `floor` (see Formulas). Liquid
   cargo multiplies swing speed ×1.25. No other randomness enters the swing — difficulty tracks
   skill, never unfair RNG (P1).
5. **One-tap release.** A single tap in AIMING commits the drop (`active.vy = 4`, → DROPPING).
   No aim-adjust, no charge, no second input — the only decision is *when to release* (P1).
6. **Fall physics.** In DROPPING the module free-falls under gravity `vy += 46 * dt`, advancing
   `y += vy * BLOCK_H * dt`. Horizontal position is frozen except for the wind-drift hook.
7. **Wind-drift hook (hazard-owned).** During the fall, `x += wind * 26 * dt`. `wind` is produced
   by environment-hazards (starts floor 8); crane-swing only consumes it here. Meteors/jolt do
   **not** act during DROPPING.
8. **Landing hand-off.** When `y >= screenYtop(topIndex) - BLOCK_H`, y snaps to that line and
   control passes to **stack-and-cut** via `_resolvePlacement()`. crane-swing does not compute
   overlap, cut, perfect, or game-over — it only delivers the landed `(x, w, type)`.
9. **Readability contract (P1).** While AIMING/DROPPING a vertical **drop guide** is drawn from
   the module to the tower top (dashed `[6,6]`). Faint white normally; flips to **gold** the
   instant `|x − below.x| ≤ PERFECT_EPS (5)`. This gold-when-aligned tell is the player's
   perfect-timing signal and must never be occluded or delayed.
10. **Claw coupling.** Claw, cable, and tractor-beam track the module's x exactly
    (`cx = a.x + shakeX + swayX`) so the swing reads as a physical pendulum; grip opens
    (`1 → 0.4`) on release.
11. **Perfect-window fairness safeguard (P1-critical).** Difficulty must scale with skill,
    never collapse into a coin-flip. The horizontal speed as the module crosses center is
    `amp · angularSpeed`; per frame at 60 fps it moves `amp·angularSpeed/60` px. If that step
    exceeds the perfect band width (`2·PERFECT_EPS = 10 px`), the module *skips over* the
    perfect zone between frames and a perfect becomes physically impossible (reads as RNG →
    P1 failure). To prevent this, the effective angular speed is capped so the center speed
    never exceeds `MAX_CENTER_SPEED (560 px/s)` → per-frame step ≤ 9.3 px < 10 px band. The
    cap engages only at extreme height (~floor 37+); floors 0–37 are unaffected. Difficulty
    keeps rising through **amplitude** (travel distance / cycle time), which stays readable.

### States and Transitions

| State | Enter condition | Behavior | Exit → next state |
|---|---|---|---|
| MENU | App boot / after OVER (`reset(toMenu=true)`) | No active module; title shown | Tap → `start()` spawns active → **AIMING** |
| AIMING | New module spawned (`_spawnActive`) at run start or after each `_commit` | `_updateAiming`: advance `phase`, integrate jolt spring, compose `x`; drop-guide + gold indicator live; claw grips; meteors can jolt | Tap (`onTap`, `vy=4`) → **DROPPING** |
| DROPPING | Player released via `onTap` | `_updateDropping`: gravity fall + wind drift; guide still drawn; grip opens | `y ≥ landY` → `_resolvePlacement()`; success → **AIMING**; fatal miss/explosion → **OVER** |
| OVER | stack-and-cut signals full miss or lives=0 | Tower frozen, game-over UI | Tap → `start()` → **AIMING** (fresh run) |

*MENU and OVER bracket the swing loop: a run is a repeated AIMING↔DROPPING cycle.*

### Interactions with Other Systems

- **camera-follow → crane-swing (in: screen-Y of tower top).** camera-follow owns `camIndex`
  smoothing; crane-swing consumes it read-only via `screenYtop(i)` to compute the landing line.
  crane-swing never writes `camIndex`. **Owner: camera-follow.**
- **cargo-types → crane-swing (in: `swayFn`, speed mult).** cargo-types owns the per-type sway
  function; crane-swing calls it read-only in `_updateAiming` with **`a.phase`** as the time arg
  (registry sways are `sin(t*…)`; here `phase` *is* that argument). Liquid supplies the ×1.25
  speed mult. **Owner: cargo-types** (function + amplitude); crane-swing owns the call site.
- **environment-hazards → crane-swing (in: wind drift + meteor jolt).** Two channels, both
  env-owned, both mutating crane-swing state: *wind* (`this.wind`) is read **only during
  DROPPING** (`a.x += wind*26*dt`; no effect in AIMING since x is recomputed each frame);
  *meteor jolt* writes `this.joltV += sign(vx)*40` **guarded to AIMING**, and crane-swing owns
  the spring integration (`k=60, c=6`) that folds `jolt` into `a.x`. **Owner: environment-hazards**
  for impulse/wind value; crane-swing owns the spring response.
- **crane-swing → stack-and-cut (out: hand-off `{x, w, type, cosmetic}` at landing).** A
  synchronous call (`_resolvePlacement()`), not a queued event. **Owner: stack-and-cut** for all
  post-contact logic (overlap/cut/perfect/commit); crane-swing owns only delivery to the contact
  point and the landing trigger.

## Formulas

### 1. Swing amplitude
`swing_amplitude = clamp(map(floor, 0, 45, W*0.14, W*0.44), W*0.14, W*0.46)`

| Variable | Symbol | Type | Range | Description |
|---|---|---|---|---|
| floor | `floor` | int | 0 … ∞ | Current tower height (blocks placed) |
| W | `W` | const | 480 | Logical screen width |

**Output Range:** `67.2 px … 211.2 px` over floors 0→45, hard-capped `220.8 px (0.46W)`.
**Example:** floor 0 → `67.2 px`; floor 22 → `137.6 px`; floor 45+ → `211.2 px` (x sweeps `240 ± 211.2`).

### 2. Swing speed
`swing_speed = clamp(map(floor, 0, 45, 1.5, 3.3), 1.5, 3.6) * (type=='liquid' ? 1.25 : 1)`

| Variable | Symbol | Type | Range | Description |
|---|---|---|---|---|
| floor | `floor` | int | 0 … ∞ | Tower height |
| type | `type.id` | enum | metal/living/liquid/… | Only `liquid` alters speed |

**Output Range:** `1.5 … 3.6 rad/s` base; liquid up to `4.5 rad/s`.
**Example:** floor 0 → 1.5 rad/s (cycle ≈ 4.19 s); floor 45 → 3.3 rad/s (cycle ≈ 1.90 s); liquid@45 → 4.125 rad/s.

### 3. Drop gravity / velocity
`vy₀ = 4 ; vy += 46 * dt ; y += vy * BLOCK_H * dt`

| Variable | Symbol | Type | Range | Description |
|---|---|---|---|---|
| vy | `vy` | float | ≥ 4 | Vertical velocity (block-heights/s) |
| g | `46` | const | — | Gravity accel (bh/s²) |
| BLOCK_H | `46` | const | 46 px | Velocity→px scale |
| dt | `dt` | float | ≤ 1/30 s | Clamped frame delta |

**Output Range:** starts at 4 bh/s, accelerates; ~5–6 block fall resolves in ~0.3–0.5 s.
**Example:** @60 fps frame 1 → `vy=4.77`, `Δy≈3.66 px`; after ~0.2 s → `Δy/frame ≈ 10 px`.

### 4. Meteor jolt spring
`acc = −k·jolt − c·joltV ; joltV += acc·dt ; jolt += joltV·dt` (impact: `joltV += sign(vx)·40`)

| Variable | Symbol | Type | Range | Description |
|---|---|---|---|---|
| jolt | `jolt` | float | ~ −6 … +6 px | Horizontal offset added to swing x |
| joltV | `joltV` | float | — | Jolt velocity; meteor adds ±40 impulse |
| k | `60` | const | — | Spring stiffness (pulls jolt→0) |
| c | `6` | const | — | Damping coefficient |

**Output Range:** underdamped decay to 0 (`ω≈7.75 rad/s`, `ζ≈0.39`); peak ≈ 5–6 px, settles ~1 s.
**Example:** left-launched meteor sets `joltV=40`; jolt springs to ~+5 px (~0.2 s), overshoots ~−2 px, rings out — nudges the swing off-center predictably rather than teleporting (P2).

### 5. Perfect window & center-speed cap (P1 fairness)
`center_step_per_frame = amp · effSpeed / 60` ; `effSpeed = min(swingSpeed, MAX_CENTER_SPEED / amp)` ; `perfect_window_ms = 2·PERFECT_EPS / (amp · effSpeed) · 1000`

| Variable | Symbol | Type | Range | Description |
|---|---|---|---|---|
| amp | `amp` | float | 20 … ~211 px | Effective (edge-clamped) amplitude |
| effSpeed | `effSpeed` | float | ≤ swingSpeed | Angular speed after the fairness cap |
| MAX_CENTER_SPEED | `560` | const | px/s | Cap on center-crossing horizontal speed |
| PERFECT_EPS | `5` | const | px | Half-width of the perfect band (locked) |

**Output Range:** with the cap, `center_step ≤ 560/60 ≈ 9.3 px` (< 10 px band) and `perfect_window ≥ ~18 ms` at all floors.
**Worked curve (narrow module):** floor 0 → step 1.7 px / window 99 ms · floor 20 → 5.0 px / 33 ms · floor 37 → 9.2 px / 18 ms (cap not yet engaged) · floor 45 → **uncapped** would be 11.6 px (skips the band!) → **capped** speed 3.3→2.67 rad/s, step 9.3 px / window 18 ms · floor 60 → capped 3.6→2.67, step 9.3 px. *Verified in browser 2026-08-10.*

## Edge Cases

- **If a tap arrives during DROPPING**: ignored (`onTap` returns at `state !== AIMING`). No re-drop, re-aim, or double-commit.
- **If a tap arrives in MENU or OVER**: it starts/restarts, not a drop. `start()` → fresh AIMING module; no `vy` set.
- **If a meteor jolt hits at the instant of release**: any jolt on the final aiming frame is already baked into the release x; no post-release deflection (impulse write is AIMING-gated, x frozen in DROPPING). No teleport.
- **If dt spikes / tab backgrounded then resumed**: no teleport. `update()` clamps `dt = min(dt, 1/30)`; `main.js` resets `last` on `visibilitychange`. A dropping module advances a bounded fraction of a block, never skipping past `targetTop`.
- **If a pointer event lands on a HUD button**: no drop — `tap()` bails at `e.target.closest('.btn,.iconbtn,a')`; start/mute handlers `stopPropagation`.
- **If the floor is very high and amplitude nears the screen edge**: bounded and self-correcting (x redriven from `sin` each frame; landing uses center `a.x`, not the clipped edge). **Soft spot:** the amplitude clamp (`W*0.46`) does not budget for `w/2 + typeSway + jolt`, so a wide/liquid/just-jolted module's *graphic* can clip past the edge. → see Open Questions.
- **If simultaneous multi-touch occurs**: exactly one drop — first `onTap` transitions AIMING→DROPPING; subsequent ones this frame hit the `state !== AIMING` guard.

## Dependencies

| Direction | System | Nature | Interface |
|---|---|---|---|
| Upstream (hard) | camera-follow | Needs tower-top screen-Y to know where the module lands | reads `screenYtop()` / `camIndex` |
| Upstream (soft) | cargo-types | Adds secondary sway + liquid speed mult | reads `type.swayFn(phase)`, `type.id` |
| Upstream (soft) | environment-hazards | Wind drift (fall) + meteor jolt (aim) | reads `this.wind`; receives `joltV` impulse |
| Downstream (hard) | stack-and-cut | Receives landed module for resolution | calls `_resolvePlacement()` with `active` |
| Downstream (soft) | juice-feedback, audio-synth | React to release/land events | triggered from resolution, not here |

*Bidirectional check:* systems-index lists crane-swing depended-on-by stack-and-cut, cargo-types, hazards — consistent.

## Tuning Knobs

| Knob | Default | Safe Range | Too High | Too Low |
|---|---|---|---|---|
| Amplitude start | 0.14W (67.2px) | 0.10W–0.18W | Early floors already stressful; kills cozy on-ramp (P2) | Floors 0–5 static; no tension |
| Amplitude end (cap 0.46W) | 0.44W (211.2px) | 0.40W–0.48W | Module clips edges; guide leaves viewport (P1) | Late game undemanding; low skill ceiling |
| Speed start | 1.5 rad/s | 1.2–1.8 | Punishes new players | Boring first minute |
| Speed end (clamp 3.6; liquid ×1.25) | 3.3 rad/s | 3.0–3.8 | Perfect window sub-frame → feels like RNG (P1 fail) | No late pressure; flat progression |
| Drop gravity | 46 | 38–55 | Too fast to read landing | Floaty; dead time after tap |
| Jolt impulse / k / c | 40 / 60 / 6 | 25–55 / 45–80 / 4–9 | Meteor yanks swing → unfair chaos (P2 fail) | Meteors imperceptible |
| Perfect guide threshold | `PERFECT_EPS` 5px | 4–7 | Perfects trivial; gold always on | Perfects near-impossible (P1) |
| Center-speed cap (`MAX_CENTER_SPEED`) | 560 px/s | 480–620 | Cap rarely bites; high-floor perfects skip the band (P1 fail) | Cap bites early; high floors feel sluggish, low skill ceiling |

> `PERFECT_EPS`, `BLOCK_H`, `BASE_W` are **LOCKED cross-system constants** (registry). Retune via
> `design/registry/entities.yaml`, never locally.

## Visual/Audio Requirements

- **Claw & tractor-beam (art-director direction):** robotic articulated gripper with a cyan
  tractor-beam cone + travelling energy rings; grip opens on release. Must read as *holding* a
  physical, swinging pendulum — motion, not a slide. Beam glow ties to P2 warmth/tech contrast.
- **Drop guide (P1 critical):** dashed vertical line, faint white → **gold** within `PERFECT_EPS`.
  Highest-priority readability element; never occluded by module, HUD, or FX.
- **Audio hooks (owned by audio-synth):** subtle rope/beam tension hum on hold (optional), a
  crisp release "tick" on tap, and the landing sound is delegated to stack-and-cut's perfect/cut
  branch (rising synth vs plasma slice). crane-swing fires the *release* cue only.
- **Haptic (owned by juice-feedback):** light tick on release; landing haptic delegated downstream.

📌 **Asset Spec** — After the art bible is approved, run `/asset-spec system:crane-swing` to
produce per-asset specs (claw states, beam cone, guide states).

## UI Requirements

No dedicated HUD widget beyond the in-world **drop guide** (covered above) and the persistent
"Bırakmak için dokun" hint (owned by hud-ui). Input rule: taps on `.btn/.iconbtn/a` never
release the module. No UX spec screen required for this system.

## Acceptance Criteria

- **GIVEN** AIMING with a module held **WHEN** no input and time advances **THEN** x oscillates about center 240 as `240 + amplitude·sin(phase)`, bounded within ±amplitude, never leaving the envelope.
- **GIVEN** floor 0 **WHEN** the swing reaches extremes **THEN** displacement ≤ 67.2 px each side (≤ peak cap 220.8 px).
- **GIVEN** a swinging module **WHEN** the player taps the play field **THEN** state → DROPPING, `vy=4`, claw grip opens (1→0.4).
- **GIVEN** DROPPING **WHEN** it descends (`vy += 46·dt`) **THEN** it lands at `screenYtop(top) − BLOCK_H`, snaps to that Y, and hands off to stack-and-cut (leaves DROPPING).
- **GIVEN** floor 0 vs 45 **WHEN** modules swing **THEN** amplitude scales 67.2→211.2 px (cap 220.8).
- **GIVEN** floor 0 vs 45, same type **WHEN** modules swing **THEN** speed scales 1.5→3.3 rad/s (cap 3.6).
- **GIVEN** liquid vs non-liquid on the same floor **THEN** liquid speed is exactly 1.25× (e.g. 1.875 vs 1.5 rad/s at floor 0).
- **GIVEN** floor ≥ 14 with a meteor crossing during AIMING **WHEN** it overlaps the module **THEN** a magnitude-40 impulse perturbs the swing in the meteor's direction, then springs back.
- **GIVEN** a swinging module **WHEN** `|x − below.x| ≤ 5 px` **THEN** the guide renders gold (~90% α, 2.5px); otherwise faint white (~25% α, 1.5px).
- **GIVEN** a mid-tier device with swing+drop+wind+meteors active **THEN** the loop sustains 60 fps (~16.7 ms/frame), physics capped at dt=1/30.
- **GIVEN** a HUD button present **WHEN** the player taps the button **THEN** no release, state stays AIMING.

## Open Questions

Technical findings from the gameplay-programmer feasibility pass. **All four addressed in code
2026-08-10** (verified via automated browser test: deterministic seed, fx-isolation, on-screen
bounds all pass). Residual work is the Unity-port fixed-timestep item.

1. ✅ **RNG reproducibility.** Seed is now injectable: `game.fixedSeed`, URL `?seed=<n>`, else
   `Date.now()`. `_resolveSeed()` — enables "günün seed'i" / replay. *Verified: same seed → identical
   cargo sequence.*
2. ✅ **Framerate-coupled RNG (mitigated).** Per-frame juice draws (`shakeX/shakeY`, debris) moved
   to a **separate `this.fxRng` channel**, so the gameplay `this.rng` stream is no longer consumed
   every frame. *Verified: heavy shake draws do not alter the gameplay sequence.* **Residual:** full
   FPS-independence for wind/meteor *timers* still needs fixed-timestep simulation → **Unity port
   (Faz 2)** item, not a rAF-build fix. Candidate `/architecture-decision`.
3. ✅ **`Math.random` leaks removed.** `_spawnDebris` and `_tumbleAndOver` now draw from `this.fxRng`;
   `_makeCosmetic` uses the seeded `this.rng`. No bare `Math.random()` on the gameplay path.
4. ✅ **Amplitude edge-clip fixed.** Effective amplitude clamped to `W/2 − w/2 − 24` (budgets
   half-width + typeSway + jolt). *Verified: worst case (full-width liquid @ floor 45) stays within
   [12, 470] px on a 480px stage.* Landing still uses center `a.x` — no gameplay change.
