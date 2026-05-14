import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = readFileSync(join(here, '../js/app.js'), 'utf8');
const stylesSource = readFileSync(join(here, '../css/styles.css'), 'utf8');

const modalPanelsWithShowcaseBorder = appSource.match(
  /<section class="modal-panel[^`]*?\$\{renderShowcaseLightBoder\(\)\}[^`]*?<div class="showcase-slider-panel modal-panel-surface">/g
) || [];

assert.equal(
  modalPanelsWithShowcaseBorder.length,
  6,
  'every modal-panel should use the showcase-slider-light-boder plus modal panel surface structure'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*>\s*\.showcase-slider-light-boder\s*\{[\s\S]*height:\s*100%[\s\S]*border-radius:\s*inherit/,
  'modal-panel should size the showcase light border to the modal panel'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*>\s*\.showcase-slider-light-boder\s*\.light-boder\s*\{[\s\S]*inset:\s*0[\s\S]*width:\s*100%[\s\S]*height:\s*100%[\s\S]*margin:\s*0/,
  'modal-panel showcase light border layers should stretch to the modal panel'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*>\s*\.modal-panel-surface\s*\{[\s\S]*position:\s*relative[\s\S]*z-index:\s*2[\s\S]*padding:\s*0 22px 22px[\s\S]*background:\s*var\(--hm-panel\)/,
  'modal-panel should wrap modal content in its own panel surface'
);

console.log('modal showcase border contracts passed');
