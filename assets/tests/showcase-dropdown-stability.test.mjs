import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const appSource = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const stylesSource = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');

assert.match(
  appSource,
  /function refreshShowcaseTrack\(kind\)[\s\S]*track\.innerHTML[\s\S]*renderImageShowcaseCard[\s\S]*renderProfileShowcaseCard/,
  'showcase animation must refresh only the showcase track, not the full app shell'
);

assert.match(
  appSource,
  /function moveSlider\(kind,\s*delta,\s*\{\s*local\s*=\s*false\s*\}\s*=\s*\{\}\)[\s\S]*if \(local && refreshShowcaseTrack\(kind\)\) return;[\s\S]*render\(\);/,
  'slider movement must support local refresh so open dropdowns are not reset'
);

assert.match(
  appSource,
  /window\.setInterval\(\(\) => \{[\s\S]*moveSlider\(kind,\s*1,\s*\{\s*local:\s*true\s*\}\);/,
  'showcase auto-advance must keep animating through a local slider update'
);

assert.doesNotMatch(
  appSource,
  /hasOpenTransientUi/,
  'showcase animation must not pause just because another UI behavior is open'
);

assert.match(
  appSource,
  /const DROPDOWN_MENU_SELECTOR = 'details\[data-dropdown-menu\]'/,
  'dropdown menus should share one real dropdown selector'
);

assert.match(
  appSource,
  /document\.addEventListener\('toggle', handleDropdownToggle, true\)/,
  'dropdown menus should use delegated toggle handling'
);

assert.match(
  appSource,
  /function handleDropdownToggle\(event\)[\s\S]*closeOpenDropdownMenus\(menu\)[\s\S]*closeShowcaseMenu\(\)/,
  'opening one dropdown must close every other menu'
);

assert.match(
  appSource,
  /function handleDocumentClick\(event\)[\s\S]*event\.target\.closest\(DROPDOWN_MENU_SELECTOR\)[\s\S]*closeOpenDropdownMenus\(\)[\s\S]*closeShowcaseMenu\(\)/,
  'clicking outside dropdown or menu regions must close all open menus'
);

assert.match(
  appSource,
  /<details class="app-select filter-chip-picker" data-dropdown-menu>/,
  'filter picker should be a shared app select dropdown menu'
);

assert.match(
  appSource,
  /<details class="date-select" data-date-select data-dropdown-menu>/,
  'date picker should be a real app dropdown menu'
);

assert.match(
  appSource,
  /<details class="card-action-menu-shell" data-menu data-dropdown-menu>/,
  'card action menu should be a real app dropdown menu'
);

assert.match(
  appSource,
  /function timeControlsHtml[\s\S]*dateSelectHtml\('Day'[\s\S]*dateSelectHtml\('Month'[\s\S]*dateSelectHtml\('Year'/,
  'day, month, and year controls should use app dropdowns instead of native select popups'
);

assert.match(
  appSource,
  /function bindDateSelectControls[\s\S]*data-date-value[\s\S]*input\.dataset\.filterKind[\s\S]*render\(\);/,
  'custom date dropdowns must update filter state and form values'
);

assert.doesNotMatch(
  appSource,
  /<select class="select" \$\{controlAttr\('(Day|Month|Year)'\)\}/,
  'date controls should not render native select dropdowns with visible OS scrollbars'
);

assert.match(
  stylesSource,
  /\.filter-dropdown-menu,\s*\.dropdown-menu,\s*\.card-action-list,\s*\.showcase-context-menu,\s*\.date-select-menu\s*\{[\s\S]*scrollbar-width:\s*none/,
  'app dropdown menus should hide Firefox scrollbars'
);

assert.match(
  stylesSource,
  /\.filter-dropdown-menu::-webkit-scrollbar,\s*\.dropdown-menu::-webkit-scrollbar,\s*\.card-action-list::-webkit-scrollbar,\s*\.showcase-context-menu::-webkit-scrollbar,\s*\.date-select-menu::-webkit-scrollbar\s*\{[\s\S]*display:\s*none/,
  'app dropdown menus should hide WebKit scrollbars'
);

console.log('showcase dropdown stability contracts passed');
