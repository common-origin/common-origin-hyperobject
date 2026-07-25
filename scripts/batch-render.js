'use strict';
/**
 * scripts/batch-render.js
 *
 * CLI tool: renders a set of seeds to PNGs, writes manifest.json,
 * and builds a contact sheet for fast visual review.
 *
 * Usage:
 *   node scripts/batch-render.js [options]
 *
 * Options:
 *   --seeds=1,2,3      Explicit seed list (comma-separated integers)
 *   --count=N          Number of random seeds to generate (default: 6)
 *                      Ignored when --seeds is supplied.
 *   --output=DIR       Output directory (default: output)
 *   --config=PATH      Path to style-config.json (default: ./style-config.json)
 */

const puppeteer = require('puppeteer');
const path      = require('path');
const fs        = require('fs');

const { render }            = require('./render');
const { buildContactSheet } = require('./contact-sheet');

// ── Parse CLI arguments ───────────────────────────────────────
const args = Object.fromEntries(
  process.argv.slice(2)
    .filter(a => a.startsWith('--'))
    .map(a => {
      const eq = a.indexOf('=');
      return eq === -1
        ? [a.slice(2), true]
        : [a.slice(2, eq), a.slice(eq + 1)];
    })
);

const outputDir  = args.output || 'output';
const configPath = args.config
  ? path.resolve(args.config)
  : path.resolve(__dirname, '../style-config.json');

let seeds;
if (args.seeds) {
  seeds = String(args.seeds).split(',').map(s => {
    const n = parseInt(s.trim(), 10);
    if (Number.isNaN(n)) throw new Error(`Invalid seed value: "${s}"`);
    return n;
  });
} else {
  const count = parseInt(args.count, 10) || 6;
  seeds = Array.from({ length: count }, () => Math.floor(Math.random() * 99999));
}

// ── Main ─────────────────────────────────────────────────────
async function main() {
  const styleConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  fs.mkdirSync(outputDir, { recursive: true });

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const entries = [];

  for (const seed of seeds) {
    const filename   = `seed_${seed}.png`;
    const outputPath = path.join(outputDir, filename);
    process.stdout.write(`Rendering seed ${seed} …`);
    try {
      await render(browser, seed, styleConfig, outputPath);
      entries.push({ seed, filename });
      process.stdout.write(` done → ${outputPath}\n`);
    } catch (err) {
      process.stdout.write(` FAILED: ${err.message}\n`);
    }
  }

  await browser.close();

  if (entries.length === 0) {
    console.error('No renders succeeded. Aborting.');
    process.exit(1);
  }

  // Write manifest — records exact inputs so any run is reproducible via
  // --seeds=... --config=...
  const manifest = {
    generatedAt: new Date().toISOString(),
    configPath:  path.relative(process.cwd(), configPath),
    styleConfig,
    seeds:       entries.map(e => e.seed),
    entries,
  };
  const manifestPath = path.join(outputDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`Manifest written: ${manifestPath}`);

  // Build contact sheet
  const sheetPath = path.join(outputDir, 'contact-sheet.png');
  const items = entries.map(e => ({
    path:  path.join(outputDir, e.filename),
    label: `seed ${e.seed}`,
  }));
  await buildContactSheet(items, sheetPath);
  console.log(`Contact sheet: ${sheetPath}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
