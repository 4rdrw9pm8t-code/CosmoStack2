# 🚀 Galactic Stack: Chaos Cargo

**Aetheris Games** · Neon space-cargo stacking game · Hyper-casual / Arcade

Drop the room module hanging from the tractor-beam claw at the perfect moment and
**keep the tower balanced**. Blocks never shrink — a perfect drop *steadies* the
tower, an off-centre drop makes it lean and wobble, and too much lean topples it
(forgiving, Tower-Bloxx style: recover by dropping toward the opposite side). Climb
from cozy house floors through apartment blocks to space habitat pods, all the way
to a black hole. Every placed floor becomes a living home with warm windows and
aliens/robots/astronauts on the balconies who panic when the tower sways. Chunky
**2.5D** look with global bloom, Apple-Arcade clean. Zero dependencies, no external
assets — pure HTML5 Canvas + JavaScript, all visuals and audio procedural.

![Galactic Stack: Chaos Cargo gameplay](assets/preview.png)

## ▶️ Play

Open `index.html` in any modern browser — no server needed:

```bash
open index.html            # macOS
xdg-open index.html        # Linux
# or serve for mobile testing:
python3 -m http.server 8000
```

A single-file build is generated at `dist/play.html` (run `node build_artifact.mjs`
to regenerate) — this is what gets published as the playable web link.

**Controls:** tap/click = drop · `Space`/`↓`/`Enter` = drop · `P`/`Esc` = pause · `M` = mute.
Add `?seed=<number>` to the URL for a fixed, repeatable run.

## 🎮 Features

**Core**
- Swing + tap + **balance**: full-size blocks; imperfect drops lean/wobble the tower, too much lean topples it, opposite drops recover it. A live balance meter shows the tower's centre of gravity.
- Perfect combo with rising synth notes; a perfect drop steadies the lean; 3× perfect → shield (auto-corrects the next slip).
- 5 chaotic cargo types: standard, live (wobbles), liquid N₂ (light), anti-gravity (freezes), explosive (be perfect!).
- Wind drift + meteors that jolt the swing.
- Living tower: warm-lit windows with silhouettes, balcony residents that panic/wave.
- Architecture progression: **house floors → apartments → space pods** (home to the stars).
- 4 atmospheres: Colony Surface → Orbit → Deep Space → Event Horizon (black hole), with ringed planet, stations, dock platforms, nebulae, shooting stars.

**Retention / meta (v0.2)**
- **Daily Challenge** — one fixed seeded tower per day.
- **Continue / revive** — one free continue per run at the height you fell.
- **Milestone & zone banners** — every 10 floors + zone-entry bonuses.
- **Best-height ghost line** you race, height in meters, zone-progress bar.
- **Clutch** near-miss reward that widens the next module.
- **Credits** currency (per floor + perfect combos), persistent best.

**Juice**
- Screen shake, color flash, hit-stop on landing, squash & stretch, rising `+credit` floaters, particles, procedural WebAudio synth, tiered haptics.

## 📁 Structure

```
index.html          — entry point, HUD & overlays
css/style.css       — neon theme
js/
  utils.js          — math, easing, seeded RNG, color
  audio.js          — procedural WebAudio synth
  particles.js      — particle system
  cargo.js          — house-floor / module rendering + characters
  background.js      — altitude-based parallax atmosphere
  game.js           — state machine, physics, cut, combo, features
  main.js           — responsive canvas, input, loop, UI
dist/play.html      — single-file build (published artifact)
build_artifact.mjs  — inlines everything into dist/play.html
design/             — studio GDD scaffolding (concept, pillars, systems, registry)
docs/               — GDD overview & production roadmap
```

## 🛠️ Technical

- Vanilla JS + Canvas 2D, zero deps, zero external art/audio (all procedural).
- 480×800 logical resolution, DPR-aware letterbox → fits any mobile screen.
- Seeded RNG (mulberry32) with a separate FX channel → fair, reproducible runs; daily-seed / replay ready.

See [`design/gdd/`](design/gdd) for the per-system GDDs and
[`docs/ROADMAP.md`](docs/ROADMAP.md) for the production plan.

---
*Prototype v0.2 — production target Unity/C# (see roadmap Phase 2).*
