# Hyperobject — Common Origin

Two competing curvilinear flow fields rendered as a 3000 × 3000 px generative art piece.

## Interactive use

Open `index.html` directly in a browser. No server needed.

| Control | Action |
|---------|--------|
| GUI panel (top-right) | Tweak every style parameter live |
| `R` | Regenerate with a new random seed |
| `S` | Save the full-resolution offscreen canvas as a PNG |

Style defaults are loaded from `style-config.json` at startup. Edit that file to change the locked style without touching the sketch.

## Seeded / reproducible output

Append `?seed=N` to fix the seed:

```
index.html?seed=42
```

Given the same seed and the same `style-config.json`, the output is pixel-identical every time. The seed governs both the noise field (`noiseSeed`) and all particle start positions (`randomSeed`).

---

## Batch render (Node + Puppeteer)

The scripts in `scripts/` drive `index.html` in headless mode to render many seeds without opening a browser window.

### Prerequisites

```bash
npm install        # installs puppeteer (downloads Chromium) and sharp
```

### Render a batch

```bash
# 6 random seeds → output/
node scripts/batch-render.js

# Explicit seeds → custom output directory
node scripts/batch-render.js --seeds=1234,5678,9012 --output=output/round-1

# More seeds, different count
node scripts/batch-render.js --count=12 --output=output/round-2

# Use an alternative style config
node scripts/batch-render.js --seeds=42 --config=experiments/warmer.json
```

Each run produces:

```
output/
  seed_1234.png        ← full 3000×3000 render
  seed_5678.png
  seed_9012.png
  manifest.json        ← exact styleConfig + seed list used
  contact-sheet.png    ← 600px thumbnail grid for quick review
```

### Re-render from a manifest

The `manifest.json` records the complete set of inputs. To reproduce a batch exactly:

```bash
node scripts/batch-render.js \
  --seeds=$(node -e "const m=require('./output/manifest.json'); console.log(m.seeds.join(','))") \
  --config=style-config.json
```

### How it works

1. `batch-render.js` opens a single Puppeteer browser and loops over seeds.
2. For each seed it calls `render.js`, which opens `index.html?seed=N&headless=1` via `file://` URL.
3. The style config is injected via `page.evaluateOnNewDocument` as `window.__STYLE_CONFIG__` — the sketch reads it before `setup()` runs, so no network round-trip is needed.
4. The sketch renders at `batchPerFrame=500` (max speed) and sets `window.__RENDER_DONE__ = true` when finished.
5. `render.js` reads `window.__PG_CANVAS__.toDataURL()` to get the full-res PNG and writes it to disk.
6. After all seeds are done, `contact-sheet.js` composites thumbnails into a labelled grid using `sharp`.

The browser sketch is the single source of truth for all rendering — no algorithm is duplicated in Node.
