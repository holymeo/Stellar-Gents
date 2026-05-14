import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  primaryDisplayName,
  primaryUserName,
  profileDisplayNames,
  profileIdentitySearchText,
  profileUserNames
} from '../js/core/profile-identities.js';
import { profileByUser } from '../js/core/utils.js';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const serverSource = await readFile(new URL('../server/server.mjs', import.meta.url), 'utf8');

const profile = {
  userName: 'kai.morrison',
  displayName: 'Kai Morrison',
  displayNames: ['Kai Morrison', 'Kai Shinzen', 'Kodo Kai'],
  userNames: ['kai.morrison', 'kai.123', 'toro_kai'],
  primaryDisplayName: 'Kodo Kai',
  primaryUserName: 'toro_kai'
};

assert.deepEqual(profileDisplayNames(profile), ['Kai Morrison', 'Kai Shinzen', 'Kodo Kai']);
assert.deepEqual(profileUserNames(profile), ['kai.morrison', 'kai.123', 'toro_kai']);
assert.equal(primaryDisplayName(profile), 'Kai Morrison');
assert.equal(primaryUserName(profile), 'kai.morrison');
assert.match(profileIdentitySearchText(profile), /kai shinzen/);
assert.match(profileIdentitySearchText(profile), /kai\.123/);
assert.equal(profileByUser([profile], 'kai.123'), profile);

const legacyProfile = {
  userName: 'ren.ito',
  displayName: 'Ren Ito'
};

assert.deepEqual(profileDisplayNames(legacyProfile), ['Ren Ito']);
assert.deepEqual(profileUserNames(legacyProfile), ['ren.ito']);
assert.equal(primaryDisplayName(legacyProfile), 'Ren Ito');
assert.equal(primaryUserName(legacyProfile), 'ren.ito');

assert.match(
  appSource,
  /id="profile-display-name-list"[\s\S]*data-profile-display-name-row[\s\S]*data-add-profile-display-name/,
  'profile modal should render repeatable Display Name rows with an Add Display Name control'
);

assert.match(
  appSource,
  /id="profile-user-name-list"[\s\S]*data-profile-user-name-row[\s\S]*data-add-profile-user-name/,
  'profile modal should render repeatable User Name rows with an Add User Name control'
);

assert.match(
  appSource,
  /data-profile-identity-drag[\s\S]*icon\('dots'/,
  'profile identity rows should render a dots drag handle before the input'
);

assert.match(
  appSource,
  /bindProfileIdentityListReordering\([\s\S]*pointerdown[\s\S]*pointermove[\s\S]*pointerup/,
  'profile identity rows should support pointer drag-and-drop reordering'
);

assert.doesNotMatch(
  appSource,
  /profilePrimaryIdentitySelects|Primary Display Name|Primary User Name/,
  'profile modal should not render primary-name dropdowns because first row is primary'
);

assert.match(
  appSource,
  /profileIdentitySearchText\(profile\)/,
  'profile filtering should search primary and secondary Display Name/User Name values'
);

assert.match(
  appSource,
  /function profileIdentityListMarkup\([\s\S]*profile-name[\s\S]*profile-meta/,
  'profile info copy should render name and username alias lists'
);

assert.match(
  serverSource,
  /normalizeProfileIdentities\(/,
  'server profile normalization should persist ordered display/user name aliases'
);

assert.match(
  serverSource,
  /primaryDisplayName:\s*normalizedDisplayNames\[0\][\s\S]*primaryUserName:\s*normalizedUserNames\[0\]/,
  'server profile normalization should derive primary identity from the first sorted value'
);

console.log('profile identity contracts passed');
