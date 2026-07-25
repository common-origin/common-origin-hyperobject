'use strict';
/**
 * scripts/render.js
 *
 * Renders a single seed to a PNG file using a pre-launched Puppeteer
 * browser instance.  The browser stays open across calls so batch-render.js
 * can reuse it for all seeds without the overhead of relaunching Chrome.
 *
 * Usage (programmatic):
 *   const { render } = require('./render');
 *   await render(browser, seed, styleConfig, '/path/to/out.png');
 */

const path = require('path');
const fs   = require('fs');

const INDEX_PATH = path.resolve(__dirname, '../index.html');
const RENDER_TIMEOUT_MS = 120_000; // 2 minutes — more than enough for 7500 particles

/**
 * @param {import('puppeteer').Browser} browser  An open Puppeteer browser.
 * @param {number}                      seed       Integer seed value.
 * @param {object}                      styleConfig Plain-object style config
 *                                                 (parsed style-config.json).
 *                                                 Pass {} to use sketch defaults.
 * @param {string}                      outputPath Absolute path for the PNG.
 */
async function render(browser, seed, styleConfig, outputPath) {
  const page = await browser.newPage();

  try {
    // Inject config and headless flag before any page scripts run.
    // evaluateOnNewDocument runs in the page context before document scripts,
    // so window.__STYLE_CONFIG__ and window.__HEADLESS__ are available when
    // the p5 sketch initialises.
    await page.evaluateOnNewDocument((cfg) => {
      window.__STYLE_CONFIG__ = cfg;
      window.__HEADLESS__     = true;
    }, styleConfig || {});

    const url = `file://${INDEX_PATH}?seed=${seed}&headless=1`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });

    // Wait for the sketch to finish drawing all particles.
    await page.waitForFunction(() => window.__RENDER_DONE__ === true, {
      timeout: RENDER_TIMEOUT_MS,
      polling: 200,
    });

    // Pull the full-resolution canvas (3000×3000) out as a data URL.
    const dataUrl = await page.evaluate(
      () => window.__PG_CANVAS__.toDataURL('image/png')
    );

    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, Buffer.from(base64, 'base64'));
  } finally {
    await page.close();
  }
}

module.exports = { render };
