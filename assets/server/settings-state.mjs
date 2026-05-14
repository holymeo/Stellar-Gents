import { COUNTRY_PRESETS } from '../js/core/countries.js';

const DEFAULT_FILTERS = {
  countries: COUNTRY_PRESETS,
  art: ['Real Life', 'Homoerotic Art', 'Homo-sensual Art', 'Game', 'Graphic Design', 'Statue - Sculpture'],
  tagsByArt: {
    'Real Life': ['Couple', 'Outdoor', 'Room', 'Shibari', 'Sketch', 'Studio'],
    'Homoerotic Art': ['Couple', 'Outdoor', 'Room', 'Shibari', 'Sketch', 'Studio'],
    'Homo-sensual Art': ['Couple', 'Outdoor', 'Room', 'Shibari', 'Sketch', 'Studio'],
    Game: ['Couple', 'Outdoor', 'Room', 'Shibari', 'Sketch', 'Studio'],
    'Graphic Design': ['Logo', 'Infographic', 'Decor', 'Poster', 'Draw', 'Metaphorical', 'ADS Banner'],
    'Statue - Sculpture': ['Toy', 'Ceramics', 'Plaster']
  },
  webUpload: ['X', 'Bluesky', 'Facebook', 'Instagram', 'Tiktok', 'Douyin', 'Linktree', 'Onlyfans', 'Fansome', 'Other'],
  contributorRoles: ['Model', 'Artist', 'Photographer']
};

const DEFAULT_SECURITY = {
  adminPasswordHash: '15e2b0d3c33891ebb0f1ef609ec419420c20e320ce94c65fbc8c3312448eb225',
  clientPasswordHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  defaultAdminPasswordChanged: false,
  defaultClientPasswordChanged: false
};

let filterSettings = clone(DEFAULT_FILTERS);
let securitySettings = { ...DEFAULT_SECURITY };

export function getFilterSettings() {
  return clone(filterSettings);
}

export function saveFilterSettings(nextSettings) {
  filterSettings = clone(nextSettings);
  return getFilterSettings();
}

export function restoreDefaultFilterSettings() {
  filterSettings = clone(DEFAULT_FILTERS);
  return getFilterSettings();
}

export function getSecuritySettings() {
  return { ...securitySettings };
}

export function saveSecuritySettings(nextSettings) {
  securitySettings = { ...securitySettings, ...nextSettings };
  return getSecuritySettings();
}

export function defaultFilters() {
  return clone(DEFAULT_FILTERS);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
