import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = readFileSync(join(here, '../js/app.js'), 'utf8');

assert.match(
  appSource,
  /function render\(options = \{\}\)[\s\S]*restoreFilterFocus\(options\.restoreFilterFocus\)/,
  'render should restore the active filter input after rebuilding the view'
);
assert.match(
  appSource,
  /function restoreFilterFocus\(focusState\)[\s\S]*document\.querySelectorAll\('\[data-filter-kind\]\[data-filter-field\]'\)[\s\S]*focus\(\{ preventScroll: true \}\)[\s\S]*setSelectionRange/,
  'filter focus restoration should find the recreated input, focus it, and preserve the caret'
);
assert.match(
  appSource,
  /function handleFilterInput\(event\)[\s\S]*document\.activeElement === target[\s\S]*selectionStart: target\.selectionStart[\s\S]*selectionEnd: target\.selectionEnd[\s\S]*render\(\{ restoreFilterFocus \}\)/,
  'search input changes should render with focus and selection restoration so consecutive typing works'
);
assert.match(
  appSource,
  /<aside class="panel setting-nav-panel">\s*\$\{renderPanelHeaderBg\(\)\}\s*<div class="panel-header"><h2 class="panel-title">Setting<\/h2><\/div>\s*<div class="setting-tabs">/,
  'setting-nav-panel should render a Setting panel title above the setting tabs'
);

console.log('search input stability contracts passed');
