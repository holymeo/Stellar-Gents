import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renameFilterRecordValue } from '../js/core/filter-settings.js';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');

const state = {
  data: {
    filters: {
      countries: ['All', 'United States', 'Japan'],
      art: ['Real Life', 'Game'],
      tagsByArt: {
        'Real Life': ['Studio', 'Outdoor'],
        Game: ['Sketch']
      },
      webUpload: ['X', 'Instagram'],
      contributorRoles: ['Artist', 'Model']
    },
    profiles: [
      {
        userName: 'kai.morrison',
        country: 'United States',
        art: ['Real Life'],
        webLinks: [{ platform: 'Instagram', url: 'https://example.test/kai' }]
      }
    ],
    images: [
      {
        id: 'holymeo-real',
        art: 'Real Life',
        tags: ['Studio', 'Outdoor'],
        webUpload: ['Instagram'],
        contributors: [{ role: 'Artist', userName: 'kai.morrison' }]
      },
      {
        id: 'holymeo-game',
        art: 'Game',
        tags: ['Studio', 'Sketch'],
        webUpload: ['X'],
        contributors: [{ role: 'Model', userName: 'kai.morrison' }]
      }
    ]
  },
  homeFilters: {
    country: ['United States'],
    art: ['Real Life'],
    tag: ['Studio'],
    webUpload: ['Instagram']
  },
  profileFilters: {
    country: ['United States'],
    art: ['Real Life'],
    webUpload: ['Instagram']
  },
  profileDetailFilters: {
    country: [],
    art: ['Real Life'],
    tag: ['Studio'],
    webUpload: ['Instagram']
  }
};

assert.equal(renameFilterRecordValue(state, 'countries', 'United States', 'USA'), true);
assert.deepEqual(state.data.filters.countries, ['All', 'USA', 'Japan']);
assert.equal(state.data.profiles[0].country, 'USA');
assert.deepEqual(state.homeFilters.country, ['USA']);
assert.deepEqual(state.profileFilters.country, ['USA']);

assert.equal(renameFilterRecordValue(state, 'art', 'Real Life', 'Portrait'), true);
assert.deepEqual(state.data.filters.art, ['Portrait', 'Game']);
assert.deepEqual(state.data.filters.tagsByArt.Portrait, ['Studio', 'Outdoor']);
assert.equal(state.data.filters.tagsByArt['Real Life'], undefined);
assert.deepEqual(state.data.profiles[0].art, ['Portrait']);
assert.equal(state.data.images[0].art, 'Portrait');
assert.deepEqual(state.homeFilters.art, ['Portrait']);
assert.deepEqual(state.profileDetailFilters.art, ['Portrait']);

assert.equal(renameFilterRecordValue(state, 'tag:Portrait', 'Studio', 'Editorial'), true);
assert.deepEqual(state.data.filters.tagsByArt.Portrait, ['Editorial', 'Outdoor']);
assert.deepEqual(state.data.images[0].tags, ['Editorial', 'Outdoor']);
assert.deepEqual(state.data.images[1].tags, ['Studio', 'Sketch']);
assert.deepEqual(state.homeFilters.tag, ['Editorial']);
assert.deepEqual(state.profileDetailFilters.tag, ['Editorial']);

assert.equal(renameFilterRecordValue(state, 'webUpload', 'Instagram', 'Threads'), true);
assert.deepEqual(state.data.filters.webUpload, ['X', 'Threads']);
assert.equal(state.data.profiles[0].webLinks[0].platform, 'Threads');
assert.deepEqual(state.data.images[0].webUpload, ['Threads']);
assert.deepEqual(state.homeFilters.webUpload, ['Threads']);
assert.deepEqual(state.profileFilters.webUpload, ['Threads']);

assert.equal(renameFilterRecordValue(state, 'contributorRoles', 'Artist', 'Painter'), true);
assert.deepEqual(state.data.filters.contributorRoles, ['Painter', 'Model']);
assert.equal(state.data.images[0].contributors[0].role, 'Painter');

assert.equal(renameFilterRecordValue(state, 'webUpload', 'Threads', 'Threads'), false);

assert.match(
  appSource,
  /data-filter-edit-chip[\s\S]*data-filter-list="\$\{escapeHtml\(listName\)\}"[\s\S]*data-filter-value="\$\{escapeHtml\(value\)\}"/,
  'Setting Filter chips should expose edit metadata for double-click editing'
);

assert.match(
  appSource,
  /addEventListener\('dblclick',\s*handleFilterRecordEditRequest\)/,
  'Setting Filter chips should bind double-click editing'
);

assert.match(
  appSource,
  /function openFilterRecordEditModal\([\s\S]*Confirm Edit[\s\S]*renameFilterRecordValue\(state,/,
  'Double-click edit modal should confirm through the linked rename helper'
);

console.log('filter record rename contracts passed');
