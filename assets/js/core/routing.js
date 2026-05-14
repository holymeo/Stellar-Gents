const DEFAULT_ROUTE = {
  tab: 'home',
  profileId: '',
  settingTab: 'trash',
  modalImageId: ''
};

const VALID_TABS = new Set(['home', 'profile', 'setting']);
const VALID_SETTING_TABS = new Set(['trash', 'filters', 'security']);

export function routeFromUrl(urlInput, options = {}) {
  const url = toUrl(urlInput);
  const segments = url.pathname.split('/').filter(Boolean).map(decodeSegment);
  const route = { ...DEFAULT_ROUTE };

  if (!segments.length) {
    route.tab = queryTab(url) || 'home';
  } else if (segments[0] === 'profile') {
    route.tab = 'profile';
    route.profileId = segments[1] || url.searchParams.get('profile') || '';
    if (segments[2] === 'image') route.modalImageId = segments[3] || '';
  } else if (segments[0] === 'setting') {
    route.tab = 'setting';
    route.settingTab = segments[1] || url.searchParams.get('setting') || DEFAULT_ROUTE.settingTab;
    if (segments[2] === 'image') route.modalImageId = segments[3] || '';
  } else if (segments[0] === 'image') {
    route.tab = 'home';
    route.modalImageId = segments[1] || '';
  } else {
    route.tab = VALID_TABS.has(segments[0]) ? segments[0] : 'home';
    if (segments[1] === 'image') route.modalImageId = segments[2] || '';
  }

  route.modalImageId = route.modalImageId || url.searchParams.get('image') || '';
  return normalizeRoute(route, options);
}

export function routeToUrl(route, options = {}) {
  const normalized = normalizeRoute(route, options);
  const path = pathForRoute(normalized);
  const params = new URLSearchParams();
  if (normalized.modalImageId) params.set('image', normalized.modalImageId);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function normalizeRoute(route = {}, { isAdmin = false } = {}) {
  const normalized = {
    ...DEFAULT_ROUTE,
    ...route,
    tab: VALID_TABS.has(route.tab) ? route.tab : DEFAULT_ROUTE.tab
  };

  if (normalized.tab === 'setting' && !isAdmin) return { ...DEFAULT_ROUTE };

  if (normalized.tab !== 'profile') normalized.profileId = '';
  if (!VALID_SETTING_TABS.has(normalized.settingTab)) normalized.settingTab = DEFAULT_ROUTE.settingTab;

  return {
    tab: normalized.tab,
    profileId: String(normalized.profileId || ''),
    settingTab: normalized.settingTab,
    modalImageId: String(normalized.modalImageId || '')
  };
}

function pathForRoute(route) {
  if (route.tab === 'profile') {
    return route.profileId ? `/profile/${encodeURIComponent(route.profileId)}` : '/profile';
  }
  if (route.tab === 'setting') {
    return route.settingTab === DEFAULT_ROUTE.settingTab ? '/setting' : `/setting/${encodeURIComponent(route.settingTab)}`;
  }
  return '/home';
}

function queryTab(url) {
  const value = url.searchParams.get('tab') || url.searchParams.get('page');
  return VALID_TABS.has(value) ? value : '';
}

function toUrl(urlInput) {
  if (urlInput instanceof URL) return urlInput;
  return new URL(String(urlInput || '/'), 'http://stellar-gents.local');
}

function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
