export function renameFilterRecordValue(state, listName, previousValue, nextValue) {
  const oldValue = cleanValue(previousValue);
  const newValue = cleanValue(nextValue);
  if (!state || !listName || !oldValue || !newValue || oldValue === newValue) return false;

  const data = state.data || state;
  const filters = data.filters;
  if (!filters) return false;

  if (listName.startsWith('tag:')) {
    const artName = listName.slice(4);
    renameTagRecord(state, data, filters, artName, oldValue, newValue);
    return true;
  }

  if (listName === 'countries') {
    filters.countries = replaceListValue(filters.countries, oldValue, newValue);
    renameActiveFilterValues(state, 'country', oldValue, newValue);
    (data.profiles || []).forEach((profile) => {
      if (profile.country === oldValue) profile.country = newValue;
    });
    return true;
  }

  if (listName === 'art') {
    filters.art = replaceListValue(filters.art, oldValue, newValue);
    renameTagGroup(filters, oldValue, newValue);
    renameActiveFilterValues(state, 'art', oldValue, newValue);
    (data.profiles || []).forEach((profile) => {
      profile.art = replaceListValue(profile.art, oldValue, newValue);
    });
    (data.images || []).forEach((image) => {
      if (image.art === oldValue) image.art = newValue;
    });
    return true;
  }

  if (listName === 'webUpload') {
    filters.webUpload = replaceListValue(filters.webUpload, oldValue, newValue);
    renameActiveFilterValues(state, 'webUpload', oldValue, newValue);
    (data.profiles || []).forEach((profile) => {
      (profile.webLinks || []).forEach((link) => {
        if (link.platform === oldValue) link.platform = newValue;
      });
    });
    (data.images || []).forEach((image) => {
      image.webUpload = replaceListValue(image.webUpload, oldValue, newValue);
    });
    return true;
  }

  if (listName === 'contributorRoles') {
    filters.contributorRoles = replaceListValue(filters.contributorRoles, oldValue, newValue);
    (data.images || []).forEach((image) => {
      (image.contributors || []).forEach((contributor) => {
        if (contributor.role === oldValue) contributor.role = newValue;
      });
    });
    return true;
  }

  filters[listName] = replaceListValue(filters[listName], oldValue, newValue);
  return true;
}

function renameTagRecord(state, data, filters, artName, oldValue, newValue) {
  if (!filters.tagsByArt) filters.tagsByArt = {};
  filters.tagsByArt[artName] = replaceListValue(filters.tagsByArt[artName], oldValue, newValue);
  renameActiveFilterValues(state, 'tag', oldValue, newValue);
  (data.images || []).forEach((image) => {
    if (image.art === artName) image.tags = replaceListValue(image.tags, oldValue, newValue);
  });
}

function renameTagGroup(filters, oldValue, newValue) {
  if (!filters.tagsByArt) filters.tagsByArt = {};
  const oldTags = filters.tagsByArt[oldValue] || [];
  const newTags = filters.tagsByArt[newValue] || [];
  delete filters.tagsByArt[oldValue];
  filters.tagsByArt[newValue] = uniqueList([...oldTags, ...newTags]);
  filters.tagsByArt = Object.fromEntries((filters.art || []).map((name) => [name, filters.tagsByArt[name] || []]));
}

function renameActiveFilterValues(state, field, oldValue, newValue) {
  ['homeFilters', 'profileFilters', 'profileDetailFilters'].forEach((groupKey) => {
    const group = state[groupKey];
    if (!group || !(field in group)) return;
    if (Array.isArray(group[field])) group[field] = replaceListValue(group[field], oldValue, newValue);
    else if (group[field] === oldValue) group[field] = newValue;
  });
}

function replaceListValue(values = [], oldValue, newValue) {
  return uniqueList((Array.isArray(values) ? values : []).map((value) => value === oldValue ? newValue : value));
}

function uniqueList(values) {
  return [...new Set(values.map(cleanValue).filter(Boolean))];
}

function cleanValue(value) {
  return String(value || '').trim();
}
