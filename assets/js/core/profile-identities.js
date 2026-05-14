export function profileDisplayNames(profile = {}) {
  return uniqueIdentityValues(profile.displayNames, profile.displayName);
}

export function profileUserNames(profile = {}) {
  return uniqueIdentityValues(profile.userNames, profile.userName);
}

export function primaryDisplayName(profile = {}) {
  return profileDisplayNames(profile)[0] || '';
}

export function primaryUserName(profile = {}) {
  return profileUserNames(profile)[0] || '';
}

export function profileIdentitySearchText(profile = {}) {
  return [...profileDisplayNames(profile), ...profileUserNames(profile)].join(' ').toLowerCase();
}

export function profileMatchesUserName(profile = {}, userName = '') {
  const target = cleanIdentityValue(userName).toLowerCase();
  return Boolean(target) && profileUserNames(profile).some((value) => value.toLowerCase() === target);
}

export function uniqueIdentityValues(values = [], fallback = '') {
  const rows = Array.isArray(values) ? values : [];
  return [...new Set([...rows, fallback].map(cleanIdentityValue).filter(Boolean))];
}

function cleanIdentityValue(value) {
  return String(value || '').trim();
}
