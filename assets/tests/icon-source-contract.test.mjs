import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { icon } from '../js/core/icons.js';
import { countryDisplayName, countryFlag, countryKey } from '../js/core/utils.js';
import { defaultFilters } from '../server/settings-state.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = readFileSync(join(here, '../js/app.js'), 'utf8');
const stylesSource = readFileSync(join(here, '../css/styles.css'), 'utf8');

function assertFigmaIcon(name, sourceClass, width, height, viewBox) {
  const markup = icon(name);
  assert.match(markup, new RegExp(`class="[^"]*${sourceClass}[^"]*"`));
  assert.match(markup, new RegExp(`width="${width}"`));
  assert.match(markup, new RegExp(`height="${height}"`));
  assert.match(markup, new RegExp(`viewBox="${viewBox}"`));
  assert.doesNotMatch(markup, /viewBox="0 0 24 24"/);
}

assertFigmaIcon('home', 'icon-home', 33, 30, '0 0 33 30');
assertFigmaIcon('user', 'icon-person', 25, 30, '0 0 25 30');
assertFigmaIcon('settings', 'icon-gear', 30, 30, '0 0 30 30');
assertFigmaIcon('search', 'icon-magnifying-glass', 30, 30, '0 0 30 30');
assertFigmaIcon('filter', 'icon-filter', 37, 30, '0 0 37 30');
assertFigmaIcon('arrowRight', 'icon-arrow-right', 37, 30, '0 0 37 30');

const dotsMarkup = icon('dots', 'icon-dots-horizontal');
assert.match(dotsMarkup, /class="icon-dots-horizontal"/);
assert.match(dotsMarkup, /width="30"/);
assert.match(dotsMarkup, /height="6"/);
assert.match(dotsMarkup, /viewBox="0 0 30 6"/);

assert.match(stylesSource, /\.icon\s*\{[\s\S]*width:\s*auto[\s\S]*height:\s*15px[\s\S]*aspect-ratio:\s*var\(--icon-source-width\) \/ var\(--icon-source-height\)/);
assert.match(stylesSource, /\.nav-tab \.icon\s*\{[\s\S]*width:\s*auto[\s\S]*height:\s*30px/);
assert.doesNotMatch(stylesSource, /\.nav-tab \.icon\s*\{[^}]*width:\s*43px/);
assert.match(stylesSource, /\.nav-tab\s*\{[^}]*align-items:\s*baseline/);

assert.match(appSource, /function cardActionMenuIcon\(\)[\s\S]*icon\('dots', 'icon-dots-horizontal'\)/);
assert.doesNotMatch(appSource, /viewBox="0 0 20 4"[\s\S]*M3\.80952 2/);

assert.match(appSource, /function renderProfileInfo\(profile\)[\s\S]*profile-info-user-line[\s\S]*profile-info-age[\s\S]*profile-flag/);
assert.match(appSource, /function renderProfileInfo\(profile\)[\s\S]*profile-info-fact categories[\s\S]*icon\('categories'/);
assert.match(appSource, /function renderProfileInfo\(profile\)[\s\S]*profile-info-fact birthdate[\s\S]*icon\('birthday'/);
assert.match(appSource, /function renderProfileInfo\(profile\)[\s\S]*profile-info-fact location[\s\S]*icon\('location'/);
assert.doesNotMatch(appSource, /rows\.map\(\(\[label,\s*value\]\)[\s\S]*<strong>\$\{escapeHtml\(label\)\}<\/strong>/);
assert.match(appSource, /function linkMarkup\(link\)[\s\S]*class="chip chip-link"[\s\S]*icon\(profileWebLinkIcon\(link\.platform\),\s*'icon chip-link-icon'\)/);
assert.match(appSource, /function profileWebLinkIcon\(platform\)[\s\S]*tiktok:\s*'linkDouyin'[\s\S]*douyin:\s*'linkDouyin'/);

const countryPresets = defaultFilters().countries;
assert.deepEqual(countryPresets.slice(0, 7), ['All', 'Vietnam', 'China', 'South Korea', 'Japan', 'Thailand', 'United States']);
assert.ok(countryPresets.length >= 190);
assert.ok(countryPresets.includes('Brazil'));
assert.ok(countryPresets.includes('France'));
assert.ok(countryPresets.includes('South Africa'));
assert.equal(countryFlag('Vietnam'), '\u{1F1FB}\u{1F1F3}');
assert.equal(countryFlag('United States'), '\u{1F1FA}\u{1F1F8}');
assert.equal(countryFlag('Thailand'), '\u{1F1F9}\u{1F1ED}');
assert.equal(countryFlag('US'), '\u{1F1FA}\u{1F1F8}');
assert.equal(countryFlag(countryDisplayName('United States')), '\u{1F1FA}\u{1F1F8}');
assert.equal(countryDisplayName('US'), 'United States');
assert.equal(countryDisplayName('Korea'), 'South Korea');
assert.equal(countryKey('United States'), 'US');
assert.equal(countryKey('Korea'), 'KR');
assert.match(appSource, /function renderProfileInfo\(profile\)[\s\S]*const countryName = countryDisplayName\(profile\.country\)[\s\S]*countryFlag\(countryName\)/);
assert.match(appSource, /function renderProfileCardInfo\(profile\)[\s\S]*const countryName = countryDisplayName\(profile\.country\)[\s\S]*countryFlag\(countryName\)/);
assert.match(stylesSource, /@font-face\s*\{[\s\S]*font-family:\s*"Stellar Profile Flag Emoji"[\s\S]*NotoColorEmoji-Regular\.ttf/);
assert.match(stylesSource, /\.profile-flag\s*\{[\s\S]*font-family:\s*"Stellar Profile Flag Emoji"/);
assert.match(appSource, /function filterImages\(images,\s*filters\)[\s\S]*countryKey\(profile\.country\)/);
assert.match(appSource, /function filterProfiles\(profiles\)[\s\S]*countryKey\(profile\.country\)/);
