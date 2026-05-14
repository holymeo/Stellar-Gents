import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = readFileSync(join(here, '../js/app.js'), 'utf8');
const stylesSource = readFileSync(join(here, '../css/styles.css'), 'utf8');

const panelHeaderCalls = appSource.match(/\$\{renderPanelHeaderBg\(\)\}/g) || [];
const modalPanelHeaders = appSource.match(/<section class="modal-panel[^`]*?\$\{renderPanelHeaderBg\(\)\}[^`]*?<div class="modal-header">/g) || [];
const modalHeadersWithCloseAfterTitle = appSource.match(/<div class="modal-header">\s*<h2 class="panel-title[\s\S]*?<\/h2>\s*<button class="icon-button"[^>]*data-(?:modal|confirm)-close/g) || [];

assert.equal(panelHeaderCalls.length, 10, 'all filter, settings, and modal panel header backgrounds should use the shared renderer');
assert.equal(modalPanelHeaders.length, 6, 'every modal-panel with a modal-header should render panel-header-bg before its header');
assert.equal(modalHeadersWithCloseAfterTitle.length, 6, 'modal-panel close buttons should sit on the right after the panel title');
assert.doesNotMatch(
  appSource,
  /<div class="modal-header">\s*<button class="icon-button"[^>]*data-(?:modal|confirm)-close[^>]*>[\s\S]*?<\/button>\s*<h2 class="panel-title/,
  'modal-panel close buttons should not render before the panel title'
);
assert.match(
  appSource,
  /<div class="modal-actions full">\s*<button class="primary-button" type="button" data-image-step-next>Next Step/,
  'the image upload Next Step button should use the same full-width right-aligned modal action row as Back, Cancel, and Create'
);
assert.doesNotMatch(
  appSource,
  /<div class="panel-header-bg" aria-hidden="true"><\/div>/,
  'panel-header-bg should no longer render as an empty clipped div'
);
assert.match(
  appSource,
  /function renderPanelHeaderBg\(\)[\s\S]*class="panel-header-bg"[\s\S]*class="panel-header-bg-left"[\s\S]*class="panel-header-bg-right"[\s\S]*viewBox="0 0 100 40"[\s\S]*M0 0H13C13\.625 0 14\.25 0\.2 14\.75 0\.6[\s\S]*class="panel-header-bg-right-edge"[\s\S]*M13 0C13\.625 0 14\.25 0\.2 14\.75 0\.6/,
  'panel-header-bg should render a fill-width left spacer, right SVG shape, and a right edge stroke that does not redraw the top plateau'
);

assert.match(
  stylesSource,
  /\.panel-header-bg\s*\{[\s\S]*height:\s*40px[\s\S]*display:\s*flex[\s\S]*overflow:\s*hidden[\s\S]*border-radius:\s*var\(--hm-panel-radius\) var\(--hm-panel-radius\) 0 0[\s\S]*corner-shape:\s*inherit[\s\S]*pointer-events:\s*none/,
  'panel-header-bg should clip its own content to the panel top corners and inherit the filter-panel corner shape'
);
assert.match(
  stylesSource,
  /\.panel-header-bg::before\s*\{[\s\S]*inset:\s*0[\s\S]*background:\s*#111110[\s\S]*box-shadow:\s*inset 0px 2px 0px #F7D540,\s*inset 0px 3px 10px rgba\(247,\s*213,\s*64,\s*0\.5\),\s*inset 0px 6px 25px rgba\(247,\s*213,\s*64,\s*0\.25\)[\s\S]*clip-path:\s*polygon\([\s\S]*calc\(100% - 87px\) 0[\s\S]*calc\(100% - 75\.5px\) 21%[\s\S]*100% 81\.25%/,
  'panel-header-bg should draw one full-width union surface across the left fill and right SVG shape'
);
assert.match(
  stylesSource,
  /\.panel-header-bg::after\s*\{[\s\S]*right:\s*87px[\s\S]*height:\s*2px[\s\S]*background:\s*#F7D540[\s\S]*box-shadow:/,
  'panel-header-bg should draw the left top glow through the right plateau to avoid a seam'
);
assert.doesNotMatch(
  stylesSource,
  /\.panel-header-bg-left,\s*\.panel-header-bg-right\s*\{[^}]*box-shadow:/,
  'left and right pieces should not draw independent shadows at their seam'
);
assert.match(
  stylesSource,
  /\.panel-header-bg-left\s*\{[\s\S]*flex:\s*1 1 auto[\s\S]*min-width:\s*0[\s\S]*background:\s*none[\s\S]*box-shadow:\s*none[\s\S]*border-radius:\s*inherit[\s\S]*border-top-right-radius:\s*0[\s\S]*border-bottom-right-radius:\s*0[\s\S]*border-bottom-left-radius:\s*0[\s\S]*corner-shape:\s*inherit/,
  'panel-header-bg-left should fill the remaining width without drawing an independent background or seam'
);
assert.doesNotMatch(
  stylesSource,
  /\.panel-header-bg-left::before\s*\{/,
  'panel-header-bg-left should not draw its own pseudo-layer because the union surface must be shared'
);
assert.match(
  stylesSource,
  /\.panel-header-bg-right\s*\{[\s\S]*width:\s*100px[\s\S]*flex:\s*0 0 100px/,
  'panel-header-bg-right should keep the fixed 100px SVG size'
);
assert.match(
  stylesSource,
  /\.panel-header-bg-right path\s*\{[\s\S]*fill:\s*transparent/,
  'the right SVG should define the geometry without painting over the union surface'
);
assert.match(
  stylesSource,
  /\.panel-header-bg-right-edge\s*\{[\s\S]*fill:\s*none[\s\S]*stroke:\s*#F7D540[\s\S]*stroke-width:\s*2[\s\S]*stroke-linecap:\s*butt[\s\S]*filter:/,
  'the right SVG should stroke the diagonal and right edge glow without rounded protruding caps'
);
assert.match(
  stylesSource,
  /\.filter-panel\s*\{[\s\S]*overflow:\s*visible/,
  'filter-panel must stay overflow visible so dropdown menus are not clipped'
);
assert.doesNotMatch(
  stylesSource,
  /\.panel-header-bg\s*\{[^}]*clip-path:/,
  'panel-header-bg should not use the old single clipped div shape'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*\{[\s\S]*padding:\s*0[\s\S]*background:\s*transparent[\s\S]*overflow:\s*auto/,
  'modal-panel should be the outer showcase-style wrapper'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*>\s*\.modal-panel-surface\s*\{[\s\S]*padding:\s*0 22px 22px[\s\S]*background:\s*var\(--hm-panel\)/,
  'modal-panel surface should keep the modal panel background and content padding'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*>\s*\.modal-panel-surface\s*>\s*\.modal-header\s*\{[\s\S]*min-height:\s*40px[\s\S]*margin-bottom:\s*10px[\s\S]*justify-content:\s*space-between/,
  'modal-panel header should align to the 40px panel-header-bg and place the close button on the right'
);
assert.match(
  stylesSource,
  /\.icon-button\[data-modal-close\]\s*\{[\s\S]*corner-shape:\s*notch/,
  'modal close icon buttons should use notch corners'
);
assert.match(
  stylesSource,
  /\.modal-panel\s*>\s*\.modal-panel-surface\s*>\s*\.form-grid,[\s\S]*\.modal-panel\s*>\s*\.modal-panel-surface\s*>\s*\.filter-stack,[\s\S]*\.modal-panel\s*>\s*\.modal-panel-surface\s*>\s*\.confirm-body,[\s\S]*\.modal-panel\s*>\s*\.modal-panel-surface\s*>\s*\.modal-actions\s*\{[\s\S]*position:\s*relative[\s\S]*z-index:\s*2/,
  'modal-panel content should sit above the shared panel-header-bg layer'
);

console.log('panel header background contracts passed');
