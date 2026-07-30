# Hyperobject — Roadmap & Research Notes

Captured 2026-07-25. Draws on research into Tyler Hobbs, Inconvergent (Anders
Hoff), Nervous System, Andy Lomas, Iñigo Quilez (2D SDFs + domain warp), Book of
Shaders (fBm / turbulence / ridge), Pete Werner (curl noise), and the p5.js
WEBGL reference.

The purpose of this document is to preserve the design thinking so future work
can pick up any thread without re-doing the research. Each avenue below is
scoped so it can be built on its own git branch, without disturbing `main`.

---

## 1. Where the project stands today

The current sketch (single-file p5.js on `main`) has independently arrived at
most of the "advanced flow field" toolkit Tyler Hobbs describes in his canonical
essay:

- Seeded reproducibility (`randomSeed` + `noiseSeed` from a single `activeSeed`).
- Two competing curvilinear flow fields ("call" A, "response" B).
- Focal weighting + rejection sampling for start positions.
- Curl blending (`curlBlend`), domain warping (`warpedNoise`, Quilez-style, 1–2
  levels), fBm control (`fbmOctaves`, `fbmFalloff`).
- Ridge detection via noise-gradient magnitude.
- Density-grid spacing discipline.
- Stroke vocabulary tiers (dust / accent) + mark modes (filament / ribbon /
  scratch) + material modes (matte / mineral / wet / charcoal).
- Vortex attractor + "organ" local attractors.
- Compositional masks (5 hand-written procedural modes).
- Preset / recipe / palette / mutation systems with a full dat.GUI surface.
- Puppeteer batch harness with manifest-based reproducibility + contact sheets.

The 2D piece is mature. What follows is what would meaningfully advance it.

---

## 2. Gaps versus the state of the art (2D)

Small but real. Every item is a candidate for its own branch.

| # | Gap | Reference | Effort |
|---|-----|-----------|--------|
| G1 | SDF-based shape masking + composition operators | Quilez 2D SDF catalogue | Medium |
| G2 | fBm noise families: turbulence `abs(n)`, ridged `1−abs(n)²`, multifractal (product of octaves) | Book of Shaders 13 | Small |
| G3 | Non-continuous distortion (angle quantized to π/N) — Hobbs' "rocky sculpted forms" | Hobbs, Flow Fields essay | Small |
| G4 | Poisson-disc (Bridson) start positions | Hobbs recommends over uniform random; Bridson 2007 | Small–Medium |
| G5 | Jobard-style guaranteed evenly-spaced flow lines | Jobard & Lefer SIGGRAPH 2002 | Medium |
| G6 | SDF obstacles that *deflect* the field (fluid wrap-around), not just clip it | Hobbs, *Ectogenesis* | Medium |
| G7 | Neighbour-interpolated bands (filled polygonal ribbons between adjacent flow curves) | Hobbs, *Stripes* series | Medium |

---

## 3. Applying the noise to a 3D shape (four paths)

p5.js's WEBGL mode gives us `box`, `sphere`, `cylinder`, `cone`, `torus`,
`ellipsoid`, `plane`, `loadModel()` (OBJ/STL), custom `p5.Geometry`,
`createShader()` / `loadShader()`, framebuffers, and `saveObj()` / `saveStl()`
for export. All four paths are viable; they differ in ambition and in what part
of the current codebase they reuse.

### Path A — Noise-displaced surface *(easiest, biggest visual leap)*

Take a high-poly `sphere()` / `torus()` / loaded mesh. Displace each vertex
along its surface normal by 3D fBm sampled at its rest position. Every existing
material / lighting / ridge parameter maps onto this directly. Result: a
sculptural object with the same visual DNA (Geological / Mycelial / Plasma) as
the current 2D piece. Exportable to STL for 3D print.

### Path B — Flow field traced across a 3D surface

Keep the geometry, run particle traces over it:
1. Sample the 3D noise field at the surface point.
2. Project the resulting vector into the tangent plane (subtract the
   normal-aligned component).
3. Step along the tangent and re-project back onto the surface.

Preserves the "call and response" idea, wrapped onto a 3D form. Renders as a
stroked mesh from any camera angle.

### Path C — Volumetric 3D particles (curl noise in a cube)

Full 3D flow field: particles live in a 3D volume, driven by 3D **curl noise**
(three noise potentials cross-differentiated → divergence-free, vortical,
mass-conserving vector field). Camera-projected polylines with existing HSB /
depth cueing vocabulary. Adds a real camera + orbit controls.

### Path D — SDF sculpture + raymarching *(largest departure)*

Port the whole piece into a fragment shader as a raymarched SDF scene.
`fieldAngle` / `warpedNoise` / `ridgeAmount` / material lighting all become GLSL
functions. Particles disappear; the piece becomes a lit, self-shadowing
volumetric object. Highest ceiling.

---

## 4. Cross-pollination from adjacent traditions

Not extensions of the current algorithm — different paradigms that could inform
future pieces or a sibling project.

- **Differential growth** (Inconvergent — *hyphae*, *differential-line*,
  *differential-mesh*, *differential-mesh-3d*). Grow a graph: nodes repel,
  edges subdivide when stretched, whole structure is attracted to a target.
  Mycelial networks, coral, veined tissue. Natural next rung above the current
  branching system.
- **Cellular growth** (Nervous System — *Floraform*, *Xylem*, *Cellular
  Structures*; Andy Lomas — *Cellular Forms*). Cells accumulate a "nutrient"
  value; when it crosses a threshold the cell splits, with topology re-linked
  to neighbours. Extends the "organ" concept from invisible influencer to
  visible propagating tissue.

---

## 5. Prioritised near-term backlog

Ordered by (visual impact ÷ implementation cost) within the current
single-file, seed-reproducible, batch-renderable paradigm.

| Rank | Item | Notes |
|------|------|-------|
| 1 | **SDF mask library + composition** (G1) | Confirmed as the next build. See §6. |
| 2 | Noise families (G2) | Small, orthogonal, adds real variety. |
| 3 | Non-continuous distortion + Poisson starts (G3, G4) | Both address Hobbs' direct critiques. |
| 4 | SDF obstacles that deflect the field (G6) | Depends on §1 landing first. **(shipped)** |
| 5 | 3D Path A — noise-displaced surface | First 3D experiment; parallel `index-3d.html`. |
| 6 | 3D Path B or Path C | Follow-up once Path A validates the shift. |
| 7 | Differential growth | Sibling paradigm; own file / own branch. |

---

## 6. Confirmed next build — SDF masks

Full spec, agreed on 2026-07-25. Stays in the single-file paradigm, no refactor,
batch harness untouched, all existing presets/recipes render byte-identical at
the same seed.

### Primitives (subset of Quilez's 2D SDF catalogue)

Circle, box, rounded-box, segment, triangle, hexagon, pentagon, star, ring,
moon, egg, heart, cross, vesica, arc, ellipse, polygon. Each returns a signed
distance in canvas-normalised units (centred, then scaled by canvas size).

### Operators

| Operator | Definition | Use |
|----------|------------|-----|
| `union(a,b)` | `min(a,b)` | Combine shapes |
| `intersect(a,b)` | `max(a,b)` | Constrain to overlap |
| `subtract(a,b)` | `max(a, -b)` | Punch holes |
| `smoothUnion(a,b,k)` | exponential smooth-min | Metaball-style blends |
| `round(sdf, r)` | `sdf - r` | Round any corner |
| `annular(sdf, r)` | `abs(sdf) - r` | Ring / onion any shape |
| `warp(sdf, k)` | evaluate at `p + warpedNoise(p) * k` | Cave-like dissolved edges |
| `rotate` / `translate` / `scale` | input transform | Domain placement |

### Composition

- New `maskSDF` field: a JSON expression tree, e.g.:

  ```json
  {
    "op": "subtract",
    "a": { "shape": "hexagon", "r": 0.35 },
    "b": {
      "op": "warp",
      "strength": 0.15,
      "node": { "shape": "circle", "r": 0.12 }
    }
  }
  ```

- Serialisable into `style-config.json` and into batch `manifest.json` — full
  reproducibility unchanged.
- Backwards compatibility: existing `maskMode` strings (`void`, `fissure`,
  `band`, `cell`, `archipelago`) are re-implemented as equivalent SDF trees so
  every current preset/recipe renders identically.
- Retain the existing `maskStrength`, `maskSoftness`, `maskRotation`,
  `maskScale`, `maskInvert` semantics.

### GUI

- New folder **★ Mask (SDF)** with a dropdown of shipped composition presets.
- "Copy current SDF as JSON" button to help iterate.
- Old `maskMode` dropdown retained (deprecated visually, still functional).

### Bonus — `maskSteer`

A finite-difference gradient of the SDF tree lets particles *follow* a mask
boundary rather than being clipped by it. New param `maskSteer` in `[0, 1]`:
`0` = pure clip (current behaviour), `1` = full tangent-follow. This is Hobbs'
*Ectogenesis* fluid-wrap-around-object move — arguably the single most
interesting compositional lever available.

---

## 7. Branch strategy

The current sketch on `main` is a shipped artefact. All exploration happens on
topic branches so `main` remains renderable and reproducible at all times.

### Naming convention

`feat/<area>-<short-slug>` for additive experiments.
`spike/<slug>` for throwaway prototypes that may not merge.

### Suggested branches (create as you start each — don't spin them up empty)

| Branch | Scope |
|--------|-------|
| `feat/sdf-masks` | §6 — SDF library, operators, composition tree, GUI, back-compat. **(shipped)** |
| `feat/noise-families` | G2 — per-field turbulence / ridged / multifractal modes. **(shipped)** |
| `feat/hobbs-touches` | G3 + G4 — angle quantize + Poisson-disc starts. **(shipped)** |
| `feat/mask-steer` | G6 — SDF gradient + tangent-follow (depends on `feat/sdf-masks`). **(shipped as maskDeflect on `feat/mask-deflect`)** |
| `feat/ribbon-bands` | G7 — neighbour-interpolated filled bands. |
| `spike/3d-displaced-surface` | Path A — new `index-3d.html`, WEBGL sphere/torus displaced by 3D fBm. |
| `spike/3d-surface-flow` | Path B — tangent-projected flow on a mesh. |
| `spike/3d-curl-volume` | Path C — volumetric curl-noise particles. |
| `spike/sdf-raymarch` | Path D — GLSL raymarched port. |
| `spike/differential-growth` | Sibling paradigm; new sketch, likely `index-growth.html`. |

### Working rules

- Each branch owns its output subdirectory (e.g. `output/sdf-masks-check/`) so
  contact sheets don't collide.
- Manifests written by the batch harness capture the full `styleConfig` — this
  is the source of truth for reproducibility across branches.
- Merge to `main` only after: (a) all existing presets/recipes render
  byte-identical at the same seed, or (b) any intentional visual regressions
  are documented in the PR/commit.
- 3D and differential-growth experiments live in parallel `index-*.html` files
  rather than folded into `index.html`. If two of them ever converge on a
  shared abstraction, that's the trigger for a modular refactor — not before.

---

## 8. Deferred / open questions

- ~~Do the noise families (G2) belong per-field (A vs B) or global?~~
  **Resolved: per-field.** `aNoiseFamily` / `bNoiseFamily` let the call and
  response use contrasting noise characters. Applied only inside `fieldAngle` —
  `ridgeAmount` and `materialLighting` stay on canonical smooth noise so ridge
  detection and lighting remain stable across family switches.
- ~~Poisson-disc (G4) needs a seeded RNG path~~ — **Resolved.** Bridson's
  algorithm routed through p5's seeded `random()` inside `buildPoissonPool()`.
  Pool is built at the top of `setup()` (headless entry) and `startRender()`
  (interactive), cached per `activeSeed + poissonRadius`, and only built when
  `startDistribution === 'poisson'` — uniform mode never touches random() here,
  preserving byte-identical output.
- Batch harness camera scripting for 3D (Path A/B/C): probably a small
  `--camera=preset` flag on `batch-render.js` that maps to fixed camera
  positions. Design once the first 3D branch lands.
- STL export from the batch harness (Path A) — `p5.saveObj()` / `saveStl()` are
  browser-side; harness would need to grab the file via a download interception
  in Puppeteer or by pulling geometry buffers through `window.__*__`.
