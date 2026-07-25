'use strict';
/**
 * scripts/contact-sheet.js
 *
 * Composites an array of PNG files into a labelled grid image using sharp.
 * sharp is used (not node-canvas) to avoid native Cairo build dependencies.
 *
 * Usage (programmatic):
 *   const { buildContactSheet } = require('./contact-sheet');
 *   await buildContactSheet(items, outputPath, options);
 *
 *   items: Array of { path: string, label: string }
 *   outputPath: absolute path for the output PNG
 *   options: optional overrides (see defaults below)
 */

const sharp = require('sharp');
const path  = require('path');

/**
 * @param {{ path: string, label: string }[]} items
 * @param {string} outputPath
 * @param {{
 *   columns?:     number,   // grid columns          (default: 3)
 *   thumbSize?:   number,   // thumbnail side px     (default: 600)
 *   padding?:     number,   // px between thumb edge and cell border (default: 10)
 *   labelHeight?: number,   // px reserved below each thumb for text (default: 30)
 * }} [options]
 */
async function buildContactSheet(items, outputPath, options = {}) {
  const {
    columns     = 3,
    thumbSize   = 600,
    padding     = 10,
    labelHeight = 30,
  } = options;

  const rows   = Math.ceil(items.length / columns);
  const cellW  = thumbSize + padding * 2;
  const cellH  = thumbSize + padding * 2 + labelHeight;
  const sheetW = cellW * columns;
  const sheetH = cellH * rows;

  const composites = [];

  for (let i = 0; i < items.length; i++) {
    const col  = i % columns;
    const row  = Math.floor(i / columns);
    const left = col * cellW + padding;
    const top  = row * cellH + padding;

    // Thumbnail
    const thumb = await sharp(items[i].path)
      .resize(thumbSize, thumbSize, { fit: 'cover', position: 'centre' })
      .toBuffer();
    composites.push({ input: thumb, left, top });

    // Label rendered as an SVG strip below the thumbnail.
    // Escaping the label text prevents SVG injection.
    const labelText = String(items[i].label || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const labelSvg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${thumbSize}" height="${labelHeight}">` +
      `<rect width="${thumbSize}" height="${labelHeight}" fill="#111111"/>` +
      `<text x="${Math.floor(thumbSize / 2)}" y="${labelHeight - 9}" ` +
      `font-family="monospace" font-size="13" fill="#cccccc" ` +
      `text-anchor="middle">${labelText}</text>` +
      `</svg>`
    );

    composites.push({ input: labelSvg, left, top: top + thumbSize });
  }

  await sharp({
    create: {
      width:      sheetW,
      height:     sheetH,
      channels:   4,
      background: { r: 0, g: 0, b: 0, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outputPath);
}

module.exports = { buildContactSheet };
