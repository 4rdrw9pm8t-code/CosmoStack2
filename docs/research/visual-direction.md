# Visual Upgrade — Direction & Techniques (Canvas 2D, no WebGL)

> Technical-art analysis for a premium / "more 3D" look · Aetheris Games · 2026-08-10
> Constraint: vanilla JS + Canvas 2D only (480×800, procedural art).

## 1. Direction options
- **(A) Enhanced 2D with real extrusion (2.5D).** Keep the leaning side-elevation gameplay, but give every block a **top face + one side face** (oblique/cabinet offset) with a fixed top-left key light, plus AO/contact shadows, rim light, and post bloom/vignette/grade. Effort **S–M**, impact **H**. **Preserves the lean physics untouched.**
- **(B) True isometric 2.5D (Ketchapp Stack / Monument Valley).** Beautiful, but its whole appeal is a *rigid* grid — a leaning/rotating tower breaks the iso-angle contract. Effort **L**, fit **poor** for a balance tower.
- **(C) Faked-perspective 3D (vanishing point).** Cinematic, but a hand-rolled 3D pipeline in Canvas 2D; perspective also hurts alignment readability. Effort **L**, risky.

**✅ Recommendation: Option A** — enhanced-2D pushed to a 2.5D ceiling. ~80% of the "solid 3D object" read for a fraction of the cost, **zero mechanical risk**. *(Implemented v0.3: per-block top + right side face, top-left light, global bloom, vignette.)*

## 2. Canvas 2D techniques
**Oblique/cabinet extrusion (the core primitive):** front face stays a true rectangle (all existing window/character art keeps working); depth = a fixed diagonal offset.
```
DEPTH = BLOCK_H * 0.34
dx =  DEPTH * cos(30°) ≈ DEPTH * 0.87    // back face horizontal skew
dy = -DEPTH * sin(30°) ≈ -DEPTH * 0.5    // back face rises up
// back corner of (px,py) = (px+dx, py+dy)
```
Draw back→front: **top face** (lightest, `mix(base,#fff,0.30)`), **right side** (darkest, `mix(base,#000,0.42)`), then the **front face** (unchanged) on top; one dark outline around the whole silhouette.

**Lighting:** bake a consistent top-left key light into the face palette (top +30% white, front mid, side −42% black); bias the front gradient diagonally top-left→bottom-right; add a 1.5px cool-white **rim light** on the top/left silhouette; **AO** seam gradient where floors meet; **contact shadow** cast onto the block below.

**Full-screen post:** **bloom** (¼-res copy → blur → composite `'lighter'` ~0.22α) ✅; **color grade** (one `soft-light` tint rect); **vignette** (radial dark edges) ✅; **DoF** = pre-blur far parallax layers to an offscreen cache (don't blur live).

**Parallax:** formalize 5 depth bands (sky → far nebula/planets → mid stations → tower → **foreground frame**) with increasing blur/desaturation by distance. A near foreground band over the tower is the biggest "camera inside a 3D world" cue.

## 3. Object detail
Thickness first (done). Then: **wrap the accent stripe onto the top-face corner** (material turns the corner) ✅; **recessed windows** (dark inset top-left, bright sill bottom-right); **emissive windows into the bloom buffer** ✅; **per-zone finishes** (matte home / concrete apt / glossy pod with an animated specular streak); **roof clutter** (vents/dishes/beacon) on the new top face for silhouette interest.

## 4. Background / environment
Richer **volumetric nebulae** (3–4 multi-hue `'lighter'` blobs + dark dust lanes) ✅ partial; extrude the mid-ground **stations/docks** to match the tower's 3D language; a **foreground parallax frame** (out-of-focus cranes/cables/dust motes); **altitude haze band** between zones; **planet atmospheric rim**; reactive sky bloom on perfects.

## 5. Prioritized plan (biggest jump first)
| # | Task | Effort | Impact | Status |
|---|------|:---:|:---:|---|
| 1 | Extrude every block (top+side, top-left light) | M | H | ✅ v0.3 |
| 2 | AO + contact shadows between floors | S | H | partial |
| 3 | Global bloom + vignette + color grade | S–M | H | ✅ bloom+vignette |
| 4 | Rim light + emissive windows into bloom | S | M–H | partial |
| 5 | Wrap accent + recessed windows + roof clutter | M | M | accent ✅ |
| 6 | Foreground parallax frame + altitude haze | M | M–H | todo |
| 7 | Volumetric nebula rework + pre-blurred far cache | M | M | partial |
| 8 | Per-zone material finishes (glossy pod streak) | M | M | todo |
| 9 | Extrude mid-ground stations/docks | M | L–M | todo |
| 10 | Reactive sky/bloom flashes on perfect | S | L–M | todo |

**Next sprint for the biggest remaining jump:** items 2, 4, 6 (AO seams, rim light + recessed windows, foreground frame + haze).

---
*Sources: EZIsometric & Red Blob Games (iso/canvas), Monument Valley GDC talk, Ketchapp Stack, 2.5D & Bloom (Wikipedia), rim/key/fill lighting guides, Tower Bloxx Deluxe 3D. Full links in research task output.*
