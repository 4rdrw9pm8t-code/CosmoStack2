# Systems Index — Galactic Stack: Chaos Cargo

> **Studio**: Aetheris Games · **Doc**: Systems Map (map-systems output) · **Updated**: 2026-08-10
> Bu tablo tasarım sırasını ve sistem bağımlılıklarını yönetir. `/design-system <ad>` bunu okur.

## Design Order & Status

| # | System | Priority | Layer | Category | Depends On | Depended On By | Status | Design Doc |
|---|--------|----------|-------|----------|-----------|----------------|--------|-----------|
| 1 | `crane-swing` | P0 | Core | Physics/Input | camera | stack-and-cut, cargo-types, hazards | Designed | [crane-swing.md](crane-swing.md) |
| 2 | `stack-and-cut` | P0 | Core | Physics | crane-swing | combo-shield, lives-fail, credits-economy, tower-architecture | Prototyped | — |
| 3 | `combo-shield` | P1 | Core | Progression | stack-and-cut | juice-feedback, audio-synth, credits-economy | Prototyped | — |
| 4 | `cargo-types` | P1 | Core | Gameplay/Content | crane-swing, stack-and-cut | difficulty, hazards | Prototyped | — |
| 5 | `lives-fail` | P1 | Core | Gameplay | stack-and-cut, cargo-types | hud-ui | Prototyped | — |
| 6 | `difficulty-curve` | P1 | Core | Progression | crane-swing, cargo-types | hazards | Prototyped | — |
| 7 | `environment-hazards` | P1 | Core | Gameplay | crane-swing, difficulty-curve | juice-feedback | Prototyped | — |
| 8 | `credits-economy` | P1 | Economy | Economy | stack-and-cut, combo-shield | hud-ui, (meta-shop) | Prototyped | — |
| 9 | `tower-architecture` | P1 | Content | Visual | stack-and-cut | — | Prototyped | — |
| 10 | `background-atmosphere` | P2 | Content | Visual | difficulty-curve | — | Prototyped | — |
| 11 | `juice-feedback` | P1 | Foundation | Visual Effects | combo-shield, hazards | — | Prototyped | — |
| 12 | `audio-synth` | P1 | Foundation | Audio | combo-shield | — | Prototyped | — |
| 13 | `hud-ui` | P1 | Foundation | UI | lives-fail, credits-economy | — | Prototyped | — |
| 14 | `camera-follow` | P2 | Foundation | Camera | — | crane-swing, stack-and-cut | Prototyped | — |

> **Status anlamı**: *Prototyped* = kodda çalışıyor ama resmi GDD'si yazılmadı ·
> *Designed* = GDD yazıldı (review bekliyor) · *Approved* = review geçti · *In Review* = revizyon gerekiyor.

## Katmanlar

- **Foundation**: camera-follow, juice-feedback, audio-synth, hud-ui
- **Core (Gameplay)**: crane-swing, stack-and-cut, combo-shield, cargo-types, lives-fail, difficulty-curve, environment-hazards
- **Economy**: credits-economy
- **Content (Visual)**: tower-architecture, background-atmosphere

## Önerilen Tasarım Sırası

Çekirdek döngü önce, çünkü diğer her şey ondan besleniyor:
`crane-swing → stack-and-cut → combo-shield → cargo-types → lives-fail → difficulty-curve
→ environment-hazards → credits-economy → tower-architecture → hud-ui → juice-feedback
→ audio-synth → background-atmosphere → camera-follow`

## Progress Tracker

- Toplam sistem: **14**
- Prototyped (kod var, GDD yok): **13**
- Designed / Approved: **1** (crane-swing)
- Not started: **0**

> Not: Oyun tam çalışır durumda (prototype v0.1). Bu iş akışı, çalışan prototipin
> arkasına **üretim-kalitesi GDD dokümantasyonu** yazmak (retrofit) içindir.
