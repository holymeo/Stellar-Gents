import { api, fileToDataUrl, setAuthToken } from './core/api.js';
import { renameFilterRecordValue } from './core/filter-settings.js';
import { icon } from './core/icons.js';
import {
  primaryDisplayName,
  primaryUserName,
  profileDisplayNames,
  profileIdentitySearchText,
  profileUserNames
} from './core/profile-identities.js';
import { routeFromUrl, routeToUrl } from './core/routing.js';
import { clearStoredSession, readStoredSession, writeStoredSession } from './core/session-storage.js';
import { ageFromBirthdate, countryDisplayName, countryFlag, countryKey, dateLabel, escapeHtml, firstImage, formatBytes, imageById, profileByUser, unique } from './core/utils.js';

const app = document.querySelector('#app');
const modalRoot = document.querySelector('#modal-root');

const VIEW_SIZE_PRESETS = [
  { label: 'Extra', size: 320 },
  { label: 'Large', size: 260 },
  { label: 'Medium', size: 250 },
  { label: 'Small', size: 160 }
];

const SLIDER_AUTO_ADVANCE_MS = 3000;
const SHOWCASE_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];
const DROPDOWN_MENU_SELECTOR = 'details[data-dropdown-menu]';
const DROPDOWN_MENU_QUERY = '.dropdown-menu, .filter-dropdown-menu, .date-select-menu, .card-action-list';
const DROPDOWN_LAYER_ID = 'dropdown-layer';
const DROPDOWN_VIEWPORT_GAP = 10;
const UI_PREFERENCES_STORAGE_KEY = 'stellar-gents.ui-preferences';
const IMAGE_SORT_VALUES = ['date-desc', 'date-asc', 'author-asc', 'author-desc'];
const PROFILE_SORT_VALUES = ['updated-desc', 'name-asc', 'name-desc'];
const DEFAULT_UI_PREFERENCES = {
  filterPanelOpen: true,
  twoColFilterWidth: 500,
  twoColSettingsWidth: 350,
  imageSort: 'date-desc',
  profileSort: 'updated-desc',
  perPage: 50,
  tileSize: 250
};

const TIME_MONTH_OPTIONS = [
  ['01', '01'],
  ['02', '02'],
  ['03', '03'],
  ['04', '04'],
  ['05', '05'],
  ['06', '06'],
  ['07', '07'],
  ['08', '08'],
  ['09', '09'],
  ['10', '10'],
  ['11', '11'],
  ['12', '12']
];

const TIME_FILTER_OPTIONS = ['All Time', 'Specific Time', 'Time Range'];
const uiPreferences = readUiPreferences();

function defaultImageFilters() {
  return {
    query: '',
    country: [],
    art: [],
    tag: [],
    webUpload: [],
    time: 'All Time',
    specificDateYear: '',
    specificDateMonth: '',
    specificDateDay: '',
    rangeStartYear: '',
    rangeStartMonth: '',
    rangeStartDay: '',
    rangeEndYear: '',
    rangeEndMonth: '',
    rangeEndDay: ''
  };
}

function readUiPreferences(storage = uiPreferencesStorage()) {
  if (!storage) return { ...DEFAULT_UI_PREFERENCES };
  try {
    return normalizeUiPreferences(JSON.parse(storage.getItem(UI_PREFERENCES_STORAGE_KEY) || 'null'));
  } catch {
    return { ...DEFAULT_UI_PREFERENCES };
  }
}

function persistUiPreferences(storage = uiPreferencesStorage()) {
  if (!storage) return;
  storage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify({
    filterPanelOpen: state.homeFilterOpen,
    twoColFilterWidth: state.twoColFilterWidth,
    twoColSettingsWidth: state.twoColSettingsWidth,
    imageSort: state.imageSort,
    profileSort: state.profileSort,
    perPage: state.imagePerPage,
    tileSize: state.tileSize
  }));
}

function normalizeUiPreferences(raw) {
  const prefs = raw && typeof raw === 'object' ? raw : {};
  return {
    filterPanelOpen: typeof prefs.filterPanelOpen === 'boolean' ? prefs.filterPanelOpen : DEFAULT_UI_PREFERENCES.filterPanelOpen,
    twoColFilterWidth: clampNumber(prefs.twoColFilterWidth, 260, 700, DEFAULT_UI_PREFERENCES.twoColFilterWidth),
    twoColSettingsWidth: clampNumber(prefs.twoColSettingsWidth, 240, 520, DEFAULT_UI_PREFERENCES.twoColSettingsWidth),
    imageSort: IMAGE_SORT_VALUES.includes(prefs.imageSort) ? prefs.imageSort : DEFAULT_UI_PREFERENCES.imageSort,
    profileSort: PROFILE_SORT_VALUES.includes(prefs.profileSort) ? prefs.profileSort : DEFAULT_UI_PREFERENCES.profileSort,
    perPage: [25, 50, 100].includes(Number(prefs.perPage)) ? Number(prefs.perPage) : DEFAULT_UI_PREFERENCES.perPage,
    tileSize: clampNumber(prefs.tileSize, 140, 320, DEFAULT_UI_PREFERENCES.tileSize)
  };
}

function uiPreferencesStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function profileCardViewState(tileSize = state.tileSize) {
  const preset = VIEW_SIZE_PRESETS.find(({ size }) => size === Number(tileSize));
  if (preset?.label === 'Extra') return 'extra';
  if (preset?.label === 'Large') return 'large';
  if (preset?.label === 'Medium') return 'medium';
  if (Number(tileSize) >= 300) return 'extra';
  if (Number(tileSize) >= 255) return 'large';
  return 'medium';
}

function profileCardWidth(view = profileCardViewState()) {
  return { medium: 200, large: 300, extra: 400 }[view] || 200;
}

const state = {
  session: null,
  data: null,
  tab: 'home',
  profileId: '',
  settingTab: 'trash',
  homeFilters: defaultImageFilters(),
  profileFilters: { query: '', country: [], art: [], webUpload: [] },
  profileDetailFilters: defaultImageFilters(),
  imageSort: uiPreferences.imageSort,
  profileSort: uiPreferences.profileSort,
  tileSize: uiPreferences.tileSize,
  homeFilterOpen: uiPreferences.filterPanelOpen,
  profileFilterOpen: uiPreferences.filterPanelOpen,
  profileDetailFilterOpen: uiPreferences.filterPanelOpen,
  twoColFilterWidth: uiPreferences.twoColFilterWidth,
  twoColSettingsWidth: uiPreferences.twoColSettingsWidth,
  imagePerPage: uiPreferences.perPage,
  profilePerPage: uiPreferences.perPage,
  profileDetailImagePerPage: uiPreferences.perPage,
  imagePage: 1,
  profilePage: 1,
  profileDetailImagePage: 1,
  modalImageId: '',
  modalFileIndex: 0,
  imageInfoDetailHidden: false,
  imageSlideIndex: 0,
  profileSlideIndex: 0,
  imageShowcasePaused: false,
  profileShowcasePaused: false,
  showcaseMenu: null
};

let imageInfoIgnoreBackdropClickUntil = 0;
let pendingConfirmAction = null;
let sliderAutoTimer = 0;
let profileIdentityDraggedRow = null;
let profileIdentityDragList = null;
let profileIdentityDragPointerId = null;

init();
window.addEventListener('popstate', () => {
  applyRouteFromLocation();
  render();
});
document.addEventListener('keydown', handleDocumentKeydown);
document.addEventListener('click', handleDocumentClick);
document.addEventListener('toggle', handleDropdownToggle, true);
window.addEventListener('resize', positionAllOpenDropdownMenus);
window.addEventListener('scroll', positionAllOpenDropdownMenus, true);

async function init() {
  applyRouteFromLocation();
  const storedSession = readStoredSession();
  if (storedSession) {
    state.session = storedSession;
    setAuthToken(storedSession.token);
    try {
      state.data = await api('bootstrap');
      resetSliderIndexes();
      normalizeRouteState();
      syncUrl({ replace: true });
      render();
      return;
    } catch {
      resetSession();
      clearStoredSession();
    }
  }
  render();
}

function resetSession() {
  state.session = null;
  state.data = null;
  state.imageShowcasePaused = false;
  state.profileShowcasePaused = false;
  state.showcaseMenu = null;
  setAuthToken('');
}

function applyRouteFromLocation() {
  const route = routeFromUrl(window.location.href, { isAdmin: !state.session || isAdmin() });
  state.tab = route.tab;
  state.profileId = route.profileId;
  state.settingTab = route.settingTab;
  state.modalImageId = route.modalImageId;
  state.modalFileIndex = 0;
}

function normalizeRouteState() {
  const route = routeFromUrl(routeToUrl(routeSnapshot(), { isAdmin: isAdmin() }), { isAdmin: isAdmin() });
  state.tab = route.tab;
  state.profileId = route.profileId;
  state.settingTab = route.settingTab;
  state.modalImageId = route.modalImageId;

  if (state.data) {
    if (state.profileId && !profileByUser(state.data.profiles, state.profileId)) state.profileId = '';
    if (state.modalImageId && !imageById(state.data.images, state.modalImageId)) state.modalImageId = '';
  }
}

function routeSnapshot() {
  return {
    tab: state.tab,
    profileId: state.profileId,
    settingTab: state.settingTab,
    modalImageId: state.modalImageId
  };
}

function syncUrl({ replace = false } = {}) {
  const nextUrl = routeToUrl(routeSnapshot(), { isAdmin: isAdmin() });
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl === currentUrl) return;
  window.history[replace ? 'replaceState' : 'pushState']({ route: routeSnapshot() }, '', nextUrl);
}

function navigateRoute(patch, options = {}) {
  Object.assign(state, patch);
  normalizeRouteState();
  syncUrl(options);
  render();
}

function render(options = {}) {
  clearDropdownLayer();
  if (!state.session) {
    clearSliderAutoAdvance();
    modalRoot.innerHTML = '';
    app.innerHTML = renderLogin();
    bindLogin();
    return;
  }
  normalizeRouteState();
  syncUrl({ replace: true });
  app.innerHTML = renderShell();
  bindShell();
  bindWorkspace();
  renderRouteModal();
  syncSliderAutoAdvance();
  restoreFilterFocus(options.restoreFilterFocus);
}

function restoreFilterFocus(focusState) {
  if (!focusState?.kind || !focusState?.field) return;
  const input = [...document.querySelectorAll('[data-filter-kind][data-filter-field]')]
    .find((node) => node.dataset.filterKind === focusState.kind && node.dataset.filterField === focusState.field);
  if (!input || typeof input.focus !== 'function') return;
  input.focus({ preventScroll: true });
  if (typeof input.setSelectionRange !== 'function') return;
  const selectionStart = Number.isInteger(focusState.selectionStart) ? focusState.selectionStart : input.value.length;
  const selectionEnd = Number.isInteger(focusState.selectionEnd) ? focusState.selectionEnd : selectionStart;
  input.setSelectionRange(selectionStart, selectionEnd);
}

function renderRouteModal() {
  if (!state.modalImageId) {
    if (modalRoot.querySelector('[data-route-modal]')) modalRoot.innerHTML = '';
    return;
  }
  const image = imageById(state.data.images, state.modalImageId);
  if (!image) {
    state.modalImageId = '';
    syncUrl({ replace: true });
    modalRoot.innerHTML = '';
    return;
  }
  renderImageInfoModal(image);
}

function renderLogin() {
  return `
    <main class="login-screen">
      <section class="login-card">
        <div class="panel-beam" aria-hidden="true"></div>
        <h1 class="brand-title">Stellar Gents</h1>
        <div class="section-kicker">Login</div>
        <form id="login-form">
          <label class="field">
            <span>Login ID</span>
            <input class="input" name="id" value="holymeo" autocomplete="username" />
          </label>
          <label class="field">
            <span>Password</span>
            <input class="input" name="password" type="password" autocomplete="current-password" />
          </label>
          <div class="login-actions">
            <button class="primary-button" type="submit">${icon('arrowRight')} Enter App</button>
            <button class="ghost-button" type="reset">${icon('refresh')} Clear</button>
          </div>
          <div class="error-text" id="login-error"></div>
        </form>
      </section>
    </main>
  `;
}

function bindLogin() {
  document.querySelector('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const error = document.querySelector('#login-error');
    error.textContent = '';
    try {
      state.session = await api('login', { method: 'POST', body: Object.fromEntries(form) });
      setAuthToken(state.session.token);
      writeStoredSession(state.session);
      state.data = await api('bootstrap');
      resetSliderIndexes();
      normalizeRouteState();
      syncUrl({ replace: true });
      render();
    } catch (err) {
      resetSession();
      clearStoredSession();
      error.textContent = err.message;
    }
  });
}

function renderShell() {
  const admin = isAdmin();
  return `
    <div class="app-shell">
      <aside class="side-rail" aria-label="Stellar Gents rail">
        <div class="side-rail-shape-fill">
          <div class="side-rail-shape-fill-fixed"></div>
          <div class="side-rail-shape-fill-auto"></div>
        </div>
        <div class="side-rail-line" aria-hidden="true"></div>
        <div class="side-rail-led" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <div class="holymeo-logo" aria-hidden="true"></div>
        <div class="author-text"><span>HOLYMEO</span></div>
      </aside>
      <header class="app-header">
        <div class="app-header-bg" aria-hidden="true">
          <span class="app-header-cap app-header-cap-left"></span>
          <span class="app-header-fill"></span>
          <span class="app-header-cap app-header-cap-right"></span>
        </div>
        <nav class="nav-tabs" aria-label="Main navigation">
          ${navButton('home', 'Home', 'home')}
          ${navButton('profile', 'Profile', 'user')}
          ${admin ? navButton('setting', 'Setting', 'settings') : ''}
        </nav>
        <h1 class="brand-title">Stellar Gents</h1>
        <div class="header-actions">
          <button class="icon-button" data-action="shutdown" title="Thoát ứng dụng">${icon('close')}</button>
        </div>
      </header>
      <main class="workspace">${renderWorkspace()}</main>
    </div>
  `;
}

function navButton(id, label, iconName) {
  return `<button class="nav-tab ${state.tab === id ? 'active' : ''}" data-tab="${id}">${icon(iconName)} <span>${label}</span></button>`;
}

function renderWorkspace() {
  if (state.tab === 'profile') return state.profileId ? renderProfileDetail() : renderProfileMain();
  if (state.tab === 'setting' && isAdmin()) return renderSettings();
  return renderHome();
}

function bindShell() {
  document.querySelectorAll('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextTab = button.dataset.tab;
      navigateRoute({
        tab: nextTab,
        profileId: nextTab === 'profile' ? state.profileId : '',
        modalImageId: ''
      });
    });
  });
  document.querySelector('[data-action="shutdown"]').addEventListener('click', async () => {
    openConfirmModal({
      title: 'Shutdown Stellar Gents',
      message: 'Thoát Stellar Gents và dừng local server?',
      confirmLabel: 'Shutdown',
      danger: true,
      onConfirm: async () => {
        clearStoredSession();
        try {
          await api('shutdown', { method: 'POST', body: {} });
        } catch {
          // Server may close before the browser receives the full response.
        }
        resetSession();
        modalRoot.innerHTML = '';
        app.innerHTML = '<main class="login-screen"><section class="login-card"><h2>Stellar Gents đã dừng</h2><p>Local server đã nhận lệnh thoát.</p></section></main>';
      }
    });
  });
}

function bindWorkspace() {
  document.querySelectorAll('[data-showcase-panel]').forEach((node) => {
    node.addEventListener('contextmenu', handleShowcasePanelClick);
  });
  document.querySelectorAll('[data-open-image]').forEach((node) => {
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-menu], [data-slide-control]')) return;
      openImageInfo(node.dataset.openImage, Number(node.dataset.openFileIndex || 0));
    });
  });
  document.querySelectorAll('[data-open-profile]').forEach((node) => {
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-menu], [data-slide-control]')) return;
      navigateRoute({
        tab: 'profile',
        profileId: node.dataset.openProfile,
        modalImageId: ''
      });
    });
  });
  document.querySelectorAll('[data-filter-kind]').forEach((node) => node.addEventListener('input', handleFilterInput));
  document.querySelectorAll('[data-chip-kind]').forEach((node) => node.addEventListener('click', handleChipClick));
  document.querySelectorAll('[data-filter-edit-chip]').forEach((node) => node.addEventListener('dblclick', handleFilterRecordEditRequest));
  bindDateSelectControls(document);
  bindAppSelectControls(document);
  bindDropdownSearchControls(document);
  document.querySelectorAll('[data-sort]').forEach((node) => node.addEventListener('change', handleSortChange));
  document.querySelectorAll('[data-per-page]').forEach((node) => node.addEventListener('change', handlePerPageChange));
  document.querySelectorAll('[data-view-size]').forEach((node) => node.addEventListener('click', handleViewSizeClick));
  document.querySelectorAll('[data-tile-size]').forEach((node) => node.addEventListener('input', handleTileSizeInput));
  document.querySelectorAll('[data-two-col-splitter]').forEach((node) => {
    node.addEventListener('pointerdown', handleTwoColSplitterPointerDown);
    node.addEventListener('keydown', handleTwoColSplitterKeydown);
  });
  document.querySelectorAll('[data-action]').forEach((node) => node.addEventListener('click', handleAction));
  document.querySelectorAll('[data-setting-tab]').forEach((node) => node.addEventListener('click', () => {
    navigateRoute({
      tab: 'setting',
      profileId: '',
      settingTab: node.dataset.settingTab,
      modalImageId: ''
    });
  }));
  document.querySelectorAll('form[data-form]').forEach((form) => form.addEventListener('submit', handleFormSubmit));
}

function renderPanelHeaderBg() {
  return `
    <div class="panel-header-bg" aria-hidden="true">
      <div class="panel-header-bg-left"></div>
      <svg class="panel-header-bg-right" width="100" height="40" viewBox="0 0 100 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 0H13C13.625 0 14.25 0.2 14.75 0.6L24.5 8.4H28.875C29.5 8.4 30.125 8.6 30.625 9L51.75 25.9C52.875 26.8 54.5 27.4 56.125 27.4H93.625C94.25 27.4 94.875 27.6 95.375 28L99.25 31.1C99.75 31.5 100 32 100 32.5V40H0V0Z"/>
        <path class="panel-header-bg-right-edge" d="M13 0C13.625 0 14.25 0.2 14.75 0.6L24.5 8.4H28.875C29.5 8.4 30.125 8.6 30.625 9L51.75 25.9C52.875 26.8 54.5 27.4 56.125 27.4H93.625C94.25 27.4 94.875 27.6 95.375 28L99.25 31.1C99.75 31.5 100 32 100 32.5V40"/>
      </svg>
    </div>
  `;
}

function renderHome() {
  const images = sortImages(filterImages(state.data.images, state.homeFilters));
  const sliderImages = sortImages(state.data.images);
  const sliderIndex = normalizeSliderIndex(state.imageSlideIndex, sliderImages.length);
  return `
    <section class="page-stack page-stack-home">
      <section class="panel showcase-panel" data-showcase="image" data-showcase-panel>
        <div class="panel-beam" aria-hidden="true"></div>
        ${sliderImages.length ? renderImageSlider(sliderImages, sliderIndex) : emptyState('Chưa có ảnh trong archive.')}
      </section>
      <section class="two-col resizable-two-col ${state.homeFilterOpen ? '' : 'filter-collapsed'}" ${twoColStyle('filter')} data-two-col-layout data-two-col-scope="filter">
        <section class="panel filter-panel" aria-hidden="${state.homeFilterOpen ? 'false' : 'true'}" ${state.homeFilterOpen ? '' : 'inert'}>
          ${renderPanelHeaderBg()}
          <div class="panel-header"><h2 class="panel-title">Filter</h2></div>
          ${renderImageFilters('home')}
        </section>
        ${renderTwoColSplitter('filter', state.homeFilterOpen)}
        <section class="panel content-panel image-panel">
          ${renderImageFrame(images, 'Image', '', 'home')}
        </section>
      </section>
    </section>
  `;
}

function renderProfileMain() {
  const profiles = sortProfiles(filterProfiles(state.data.profiles));
  const sliderProfiles = sortProfiles(state.data.profiles);
  const sliderIndex = normalizeSliderIndex(state.profileSlideIndex, sliderProfiles.length);
  return `
    <section class="page-stack page-stack-profile">
      <section class="panel showcase-panel" data-showcase="profile" data-showcase-panel>
        <div class="panel-beam" aria-hidden="true"></div>
        ${sliderProfiles.length ? renderProfileSlider(sliderProfiles, sliderIndex) : emptyState('Chưa có profile tác giả.')}
      </section>
      <section class="two-col resizable-two-col ${state.profileFilterOpen ? '' : 'filter-collapsed'}" ${twoColStyle('filter')} data-two-col-layout data-two-col-scope="filter">
        <section class="panel filter-panel" aria-hidden="${state.profileFilterOpen ? 'false' : 'true'}" ${state.profileFilterOpen ? '' : 'inert'}>
          ${renderPanelHeaderBg()}
          <div class="panel-header"><h2 class="panel-title">Filter</h2></div>
          ${renderProfileFilters()}
        </section>
        ${renderTwoColSplitter('filter', state.profileFilterOpen)}
        <section class="panel content-panel profile-panel">
          ${renderProfileFrame(profiles)}
        </section>
      </section>
    </section>
  `;
}

function renderProfileFrame(profiles) {
  const page = paginatedItems(profiles, 'profile');
  return `
    <div class="profile-frame-runtime">
      <div class="toolbar">
        <div class="toolbar-left">
          <h2 class="panel-title">Profile</h2>
          ${filterToggleButton('profile', state.profileFilterOpen)}
          ${isAdmin() ? `<button class="ghost-button" data-action="add-profile">${icon('plus')} Add Profile</button>
          <button class="ghost-button" data-action="add-image">${icon('plus')} Add Image</button>` : ''}
        </div>
        <div class="toolbar-right toolbar-control-row">
          <label class="toolbar-control">
            <span class="form-label">Sort By</span>
            ${appSelectControl({
              value: state.profileSort,
              options: [['updated-desc', 'Date Added'], ['name-asc', 'Name Ascending'], ['name-desc', 'Name Descending']],
              inputAttrs: { 'data-sort': 'profile' }
            })}
          </label>
          ${perPageControl('profile', state.profilePerPage)}
          ${renderViewControl()}
        </div>
      </div>
      <div class="grid profile-grid" data-tile-grid data-profile-grid data-profile-card-view="${profileCardViewState()}" style="--tile-size:${state.tileSize}px; --profile-card-width:${profileCardWidth()}px">
        ${page.items.map(renderProfileCard).join('') || emptyState('KhÃ´ng cÃ³ profile phÃ¹ há»£p bá»™ lá»c.')}
      </div>
      ${renderPagination('profile', page)}
    </div>
  `;
}

function renderProfileDetail() {
  const profile = profileByUser(state.data.profiles, state.profileId);
  if (!profile) {
    state.profileId = '';
    return renderProfileMain();
  }
  const relatedUserNames = profileUserNames(profile);
  const relatedImages = state.data.images.filter((image) => image.contributors?.some((row) => relatedUserNames.includes(row.userName)));
  const images = sortImages(filterImages(relatedImages, state.profileDetailFilters));
  return `
    <section class="page-stack profile-detail">
      <section class="panel profile-info-panel">
        <div class="panel-beam" aria-hidden="true"></div>
        ${renderProfileInfo(profile)}
      </section>
      <section class="profile-detail-image-layout resizable-two-col ${state.profileDetailFilterOpen ? '' : 'filter-collapsed'}" ${twoColStyle('filter')} data-two-col-layout data-two-col-scope="filter">
        <section class="panel filter-panel" aria-hidden="${state.profileDetailFilterOpen ? 'false' : 'true'}" ${state.profileDetailFilterOpen ? '' : 'inert'}>
          ${renderPanelHeaderBg()}
          <div class="panel-header"><h2 class="panel-title">Filter</h2></div>
          ${renderImageFilters('profileDetail')}
        </section>
        ${renderTwoColSplitter('filter', state.profileDetailFilterOpen)}
        <section class="panel content-panel profile-images-panel">
          ${renderImageFrame(images, 'Image', profile.userName, 'profileDetail')}
        </section>
      </section>
    </section>
  `;
}

function renderImageFrame(images, title, profileUserName = '', scope = 'home') {
  const pageKey = scope === 'profileDetail' ? 'profileDetailImage' : 'image';
  const filterOpen = scope === 'profileDetail' ? state.profileDetailFilterOpen : state.homeFilterOpen;
  const perPage = scope === 'profileDetail' ? state.profileDetailImagePerPage : state.imagePerPage;
  const page = paginatedItems(images.flatMap((image) => imageCardItems(image)), pageKey);
  return `
    <div class="toolbar">
      <div class="toolbar-left">
        <h2 class="panel-title">${escapeHtml(title)}</h2>
        ${filterToggleButton(scope, filterOpen)}
        ${isAdmin() ? `<button class="ghost-button" data-action="add-image" data-profile="${escapeHtml(profileUserName)}">${icon('plus')} Add Image</button>` : ''}
      </div>
      <div class="toolbar-right toolbar-control-row">
        <label class="toolbar-control">
          <span class="form-label">Sort By</span>
          ${appSelectControl({
            value: state.imageSort,
            options: [['date-desc', 'Date Added'], ['date-asc', 'Date Oldest'], ['author-asc', 'Author Ascending'], ['author-desc', 'Author Descending']],
            inputAttrs: { 'data-sort': 'image' }
          })}
        </label>
        ${perPageControl(pageKey, perPage)}
        ${renderViewControl()}
      </div>
    </div>
    <div class="grid paginated-grid" data-tile-grid style="--tile-size:${state.tileSize}px">
      ${page.items.map(({ image, file, fileIndex }) => renderImageCard(image, file, fileIndex)).join('') || emptyState('No images match the current filters.')}
    </div>
    ${renderPagination(pageKey, page)}
  `;
}

function renderViewSizeButtons() {
  return VIEW_SIZE_PRESETS.map(({ label, size }) => `
    <button class="chip view-size-chip ${state.tileSize === size ? 'active' : ''}" type="button" data-view-size="${size}" title="${escapeHtml(label)}">${icon(label.toLowerCase())}</button>
  `).join('');
}

function renderViewControl() {
  return `
    <div class="toolbar-control view-control">
      <span class="form-label">View</span>
      <div class="view-options">
        ${renderViewSizeButtons()}
        <input class="range" type="range" min="140" max="320" value="${state.tileSize}" data-tile-size aria-label="Manual card size" />
      </div>
    </div>
  `;
}

function filterToggleButton(scope, active) {
  return `
    <button class="ghost-button filter-toggle ${active ? 'active' : ''}" type="button" data-action="toggle-filter" data-filter-scope="${escapeHtml(scope)}" aria-pressed="${active ? 'true' : 'false'}">
      ${icon('filter')} Filter
    </button>
  `;
}

function perPageControl(scope, value) {
  return `
    <label class="toolbar-control">
      <span class="form-label">Per Page</span>
      ${appSelectControl({
        value: String(value),
        options: [['25', '25'], ['50', '50'], ['100', '100']],
        className: 'select-compact',
        inputAttrs: { 'data-per-page': scope }
      })}
    </label>
  `;
}

function twoColStyle(scope) {
  const width = scope === 'settings' ? state.twoColSettingsWidth : state.twoColFilterWidth;
  return `style="--two-col-sidebar:${width}px"`;
}

function renderTwoColSplitter(scope, active = true) {
  return `
    <div class="two-col-splitter ${active ? '' : 'is-disabled'}" role="separator" aria-orientation="vertical" tabindex="${active ? '0' : '-1'}" data-two-col-splitter data-splitter-scope="${escapeHtml(scope)}" aria-label="Resize ${scope === 'settings' ? 'settings navigation' : 'filter panel'}"></div>
  `;
}

function imageCardItems(image) {
  const files = image.files?.length ? image.files : [{ url: firstImage(image), id: image.id }];
  return files.map((file, fileIndex) => ({ image, file, fileIndex }));
}

function paginatedItems(items, scope) {
  const { pageKey, perPageKey } = paginationKeys(scope);
  const perPage = Math.max(1, Number(state[perPageKey]) || 50);
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = Math.min(Math.max(1, Number(state[pageKey]) || 1), totalPages);
  state[pageKey] = currentPage;
  const start = (currentPage - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    currentPage,
    totalPages,
    totalItems: items.length
  };
}

function paginationKeys(scope) {
  if (scope === 'profile') return { pageKey: 'profilePage', perPageKey: 'profilePerPage' };
  if (scope === 'profileDetailImage') return { pageKey: 'profileDetailImagePage', perPageKey: 'profileDetailImagePerPage' };
  return { pageKey: 'imagePage', perPageKey: 'imagePerPage' };
}

function renderPagination(scope, page) {
  const indexes = paginationIndexes(page.currentPage, page.totalPages);
  return `
    <nav class="pagination" aria-label="Pagination">
      <button class="chip chip-pagination-arrow" type="button" data-action="page-prev" data-page-scope="${escapeHtml(scope)}" ${page.currentPage === 1 ? 'disabled' : ''}>${icon('arrowLeft')}</button>
      ${indexes.map((index) => index === 'gap'
        ? '<span class="chip chip-pagination is-gap">...</span>'
        : `<button class="chip chip-pagination ${index === page.currentPage ? 'active' : ''}" type="button" data-action="page-set" data-page-scope="${escapeHtml(scope)}" data-page="${index}">${index}</button>`).join('')}
      <button class="chip chip-pagination-arrow" type="button" data-action="page-next" data-page-scope="${escapeHtml(scope)}" ${page.currentPage === page.totalPages ? 'disabled' : ''}>${icon('arrowRight')}</button>
    </nav>
  `;
}

function paginationIndexes(currentPage, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const set = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1, 2, totalPages - 1]);
  const values = [...set].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  return values.flatMap((value, index) => index > 0 && value - values[index - 1] > 1 ? ['gap', value] : [value]);
}

function renderImageSlider(images, activeIndex) {
  return renderShowcase({
    kind: 'image',
    items: images,
    activeIndex,
    previousAction: 'image-slide-prev',
    nextAction: 'image-slide-next',
    renderCard: renderImageShowcaseCard
  });
}

function renderProfileSlider(profiles, activeIndex) {
  return renderShowcase({
    kind: 'profile',
    items: profiles,
    activeIndex,
    previousAction: 'profile-slide-prev',
    nextAction: 'profile-slide-next',
    renderCard: renderProfileShowcaseCard
  });
}

function renderShowcase({ kind, items, activeIndex, previousAction, nextAction, renderCard }) {
  const offsets = showcaseOffsets(items.length);
  const index = normalizeSliderIndex(activeIndex, items.length);
  const paused = isShowcasePaused(kind);
  return `
    <div class="showcase-slider showcase-slider-${escapeHtml(kind)} ${paused ? 'is-paused' : ''}" data-showcase="${escapeHtml(kind)}">
      ${renderShowcaseLightBoder()}
      <div class="showcase-slider-panel">
        <button class="icon-button showcase-arrow showcase-arrow-left" type="button" data-action="${escapeHtml(previousAction)}" data-slide-control title="Previous ${escapeHtml(kind)}">${showcaseArrowFrame(`${kind}-left`)}${showcaseArrowIcon()}</button>
        <div class="showcase-track">
          ${offsets.map((offset) => {
            const itemIndex = normalizeSliderIndex(index + offset, items.length);
            return renderCard(items[itemIndex], {
              active: offset === 0,
              offset,
              depth: Math.min(Math.abs(offset), 3),
              position: offset < 0 ? 'before' : offset > 0 ? 'after' : 'current'
            });
          }).join('')}
        </div>
        <button class="icon-button showcase-arrow showcase-arrow-right" type="button" data-action="${escapeHtml(nextAction)}" data-slide-control title="Next ${escapeHtml(kind)}">${showcaseArrowFrame(`${kind}-right`)}${showcaseArrowIcon()}</button>
      </div>
    </div>
    ${renderShowcaseContextMenu(kind)}
  `;
}

function renderShowcaseLightBoder() {
  return `
    <div class="showcase-slider-light-boder" aria-hidden="true">
      <div class="light-boder light-boder-01"><span class="light-boder-stroke"></span></div>
      <div class="light-boder light-boder-02"><span class="light-boder-stroke"></span></div>
      <div class="light-boder light-boder-03"><span class="light-boder-stroke"></span></div>
    </div>
  `;
}

function showcaseArrowFrame(suffix) {
  const safeSuffix = suffix.replace(/[^a-z0-9_-]/gi, '');
  return `
    <svg class="showcase-arrow-frame" width="50" height="60" viewBox="0 0 50 60" aria-hidden="true" fill="none" xmlns="http://www.w3.org/2000/svg">
      <foreignObject x="-4" y="-4" width="74" height="68">
        <div xmlns="http://www.w3.org/1999/xhtml" style="backdrop-filter:blur(2px);clip-path:url(#${safeSuffix}-bgblur_0_75_170_clip_path);height:100%;width:100%"></div>
      </foreignObject>
      <g filter="url(#${safeSuffix}-filter0_i_75_170)" data-figma-bg-blur-radius="4">
        <path d="M47.6 60H17.1C15.8 60 14.5 59.5 13.6 58.5L0.6 45.6C0.2 45.2 0 44.7 0 44.2V15.8C0 15.3 0.2 14.8 0.6 14.4L13.5 1.5C14.5 0.5 15.7 0 17.1 0H45C47.8 0 50 2.2 50 5V57.6C50 58.9 48.9 60 47.6 60Z" fill="url(#${safeSuffix}-paint0_linear_75_170)" fill-opacity="0.2"/>
        <path d="M17.0996 0.5H45C47.5239 0.5 49.5 2.47614 49.5 5V57.5996C49.5 58.6235 48.6235 59.5 47.5996 59.5H17.0996C15.9233 59.4999 14.7653 59.0468 13.9717 58.165L13.9521 58.1455L0.952148 45.2451C0.64392 44.9362 0.500051 44.5628 0.5 44.2002V15.7998C0.500052 15.4368 0.644226 15.063 0.953125 14.7539L13.8535 1.85352C14.7607 0.946307 15.8339 0.500092 17.0996 0.5Z" stroke="url(#${safeSuffix}-paint1_linear_75_170)"/>
      </g>
      <defs>
        <filter id="${safeSuffix}-filter0_i_75_170" x="-4" y="-4" width="74" height="68" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
          <feFlood flood-opacity="0" result="BackgroundImageFix"/>
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape"/>
          <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
          <feOffset dx="20"/>
          <feGaussianBlur stdDeviation="12"/>
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1"/>
          <feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.1 0"/>
          <feBlend mode="normal" in2="shape" result="effect1_innerShadow_75_170"/>
        </filter>
        <clipPath id="${safeSuffix}-bgblur_0_75_170_clip_path" transform="translate(4 4)">
          <path d="M47.6 60H17.1C15.8 60 14.5 59.5 13.6 58.5L0.6 45.6C0.2 45.2 0 44.7 0 44.2V15.8C0 15.3 0.2 14.8 0.6 14.4L13.5 1.5C14.5 0.5 15.7 0 17.1 0H45C47.8 0 50 2.2 50 5V57.6C50 58.9 48.9 60 47.6 60Z"/>
        </clipPath>
        <linearGradient id="${safeSuffix}-paint0_linear_75_170" x1="50" y1="30" x2="0" y2="30" gradientUnits="userSpaceOnUse">
          <stop stop-color="white" stop-opacity="0"/>
          <stop offset="1" stop-color="white" stop-opacity="0.1"/>
        </linearGradient>
        <linearGradient id="${safeSuffix}-paint1_linear_75_170" x1="50" y1="30" x2="0" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0.201923" stop-color="#F7D540" stop-opacity="0"/>
          <stop offset="1" stop-color="#F7D540"/>
        </linearGradient>
      </defs>
    </svg>
  `;
}

function showcaseArrowIcon() {
  return `
    <svg class="icon" width="17" height="30" viewBox="0 0 17 30" aria-hidden="true" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M16.4255 0.573066C17.1915 1.33715 17.1915 2.57594 16.4255 3.34003L4.73555 15L16.4255 26.6601C17.1915 27.424 17.1915 28.6627 16.4255 29.4271C15.6595 30.191 14.4175 30.191 13.6515 29.4271L0.574514 16.3835C0.20666 16.0166 0 15.5189 0 15C0 14.4811 0.20666 13.9835 0.574514 13.6166L13.6515 0.573066C14.4175 -0.191022 15.6595 -0.191022 16.4255 0.573066Z" fill="currentColor"/>
    </svg>
  `;
}

function renderImageShowcaseCard(image, slot) {
  const author = displayAuthor(image);
  const displayName = author ? primaryDisplayName(author) : '';
  const userName = author ? primaryUserName(author) : '';
  const className = showcaseCardClass(slot);
  const info = slot.active ? `
      <div class="showcase-info">
        <h3>${escapeHtml(displayName || 'Unknown Creator')}</h3>
        <p>@${escapeHtml(userName || 'unknown')}</p>
      </div>` : '';
  return `
    <article class="${className}" data-open-image="${escapeHtml(image.id)}">
      <img src="${escapeHtml(firstImage(image))}" alt="${escapeHtml(image.caption || image.id)}" />
${info}
    </article>
  `;
}

function renderProfileShowcaseCard(profile, slot) {
  const avatar = firstImage(imageById(state.data.images, profile.avatarImageId)) || fallbackAvatar(profile);
  const displayName = primaryDisplayName(profile);
  const userName = primaryUserName(profile);
  const className = showcaseCardClass(slot);
  const info = slot.active ? `
      <div class="showcase-info">
        <h3>${escapeHtml(displayName)}</h3>
        <p>@${escapeHtml(userName)}</p>
      </div>` : '';
  return `
    <article class="${className}" data-open-profile="${escapeHtml(profile.userName)}">
      <img src="${escapeHtml(avatar)}" alt="${escapeHtml(displayName)}" />
${info}
    </article>
  `;
}

function renderShowcaseContextMenu(kind) {
  if (!isAdmin() || state.showcaseMenu?.kind !== kind) return '';
  const x = Math.max(12, Math.min(window.innerWidth - 210, state.showcaseMenu.x));
  const y = Math.max(12, Math.min(window.innerHeight - 72, state.showcaseMenu.y));
  return `
    <div class="showcase-context-menu" data-showcase-menu style="left:${x}px; top:${y}px">
      <button type="button" data-action="stop-showcase-animation" data-showcase-kind="${escapeHtml(kind)}">Stop Animation</button>
    </div>
  `;
}

function showcaseCardClass(slot) {
  return [
    'showcase-card',
    slot.active ? 'showcase-card-featured' : 'showcase-card-rail',
    `showcase-${slot.position}`,
    `showcase-depth-${slot.depth}`
  ].join(' ');
}

function showcaseOffsets(length) {
  if (length <= 1) return [0];
  if (length <= 3) return [-1, 0, 1];
  if (length === 4) return [-2, -1, 0, 1];
  if (length === 5) return [-2, -1, 0, 1, 2];
  if (length === 6) return [-3, -2, -1, 0, 1, 2];
  return SHOWCASE_OFFSETS;
}

function renderImageCards(image) {
  const files = image.files?.length ? image.files : [{ url: firstImage(image), id: image.id }];
  return files.map((file, fileIndex) => renderImageCard(image, file, fileIndex));
}

function renderImageCard(image, file = image.files?.[0], fileIndex = 0) {
  const menu = isAdmin() ? renderImageCardMenu(image.id) : '';
  const imageUrl = file?.url || firstImage(image);
  return `
    <article class="card image-card" data-open-image="${escapeHtml(image.id)}" data-open-file-index="${fileIndex}">
      ${menu}
      <div class="image-media"><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(image.caption || image.id)}" /></div>
    </article>
  `;
}

function cardActionMenuIcon() {
  return icon('dots', 'icon-dots-horizontal');
}

function renderImageCardMenu(imageId) {
  return `
    <details class="card-action-menu-shell" data-menu data-dropdown-menu>
      <summary class="card-action-menu" aria-label="Image actions">${cardActionMenuIcon()}</summary>
      <div class="card-action-list">
        <button class="card-action-item" type="button" data-action="edit-image" data-image="${escapeHtml(imageId)}">${icon('edit')} Edit</button>
        <button class="card-action-item danger" type="button" data-action="remove-image" data-image="${escapeHtml(imageId)}">${icon('trash')} Remove</button>
      </div>
    </details>
  `;
}

function renderProfileCard(profile) {
  const avatar = firstImage(imageById(state.data.images, profile.avatarImageId)) || fallbackAvatar(profile);
  const menu = isAdmin() ? renderProfileCardMenu(profile.userName) : '';
  const displayName = primaryDisplayName(profile);
  const userName = primaryUserName(profile);
  const art = (profile.art || []).slice(0, 3);
  const info = renderProfileCardInfo(profile);
  const artMarkup = renderProfileCardArt(art);
  const view = profileCardViewState();
  return `
    <article class="card profile-card" data-profile-card-view="${view}" data-open-profile="${escapeHtml(profile.userName)}">
      <div class="profile-avatar">
        <img src="${escapeHtml(avatar)}" alt="${escapeHtml(displayName)}" />
      </div>
      <div class="profile-card-body">
        <h3>${escapeHtml(displayName)}</h3>
        <div class="meta">@${escapeHtml(userName)}</div>
        <div class="profile-card-inline-info">${info}</div>
        ${artMarkup}
      </div>
      <div class="profile-card-side-info">
        ${info}
        ${artMarkup}
      </div>
      ${menu}
    </article>
  `;
}

function renderProfileCardInfo(profile) {
  const age = ageFromBirthdate(profile.birthdate);
  const countryName = countryDisplayName(profile.country);
  const location = profile.locationDetail || countryName || 'Unknown';
  return `
    <div class="profile-card-info-row">
      ${age ? `<span class="profile-card-age" title="Age">${escapeHtml(age)}</span>` : ''}
      ${countryName ? `<span class="profile-flag" title="${escapeHtml(countryName)}" aria-label="${escapeHtml(countryName)}">${countryFlag(countryName)}</span>` : ''}
      <span class="profile-location-detail">${escapeHtml(location)}</span>
    </div>
  `;
}

function renderProfileCardArt(art) {
  if (!art.length) return '';
  return `<div class="profile-card-art">${art.map((item) => `<span>${escapeHtml(item)}</span>`).join('')}</div>`;
}

function renderProfileCardMenu(userName) {
  return `
    <details class="card-action-menu-shell" data-menu data-dropdown-menu>
      <summary class="card-action-menu" aria-label="Profile actions">${cardActionMenuIcon()}</summary>
      <div class="card-action-list">
        <button class="card-action-item" type="button" data-action="edit-profile" data-user="${escapeHtml(userName)}">${icon('edit')} Edit</button>
        <button class="card-action-item danger" type="button" data-action="remove-profile" data-user="${escapeHtml(userName)}">${icon('trash')} Remove</button>
      </div>
    </details>
  `;
}

function renderProfileInfo(profile) {
  const avatar = firstImage(imageById(state.data.images, profile.avatarImageId)) || fallbackAvatar(profile);
  const displayName = primaryDisplayName(profile);
  const age = ageFromBirthdate(profile.birthdate);
  const countryName = countryDisplayName(profile.country);
  const categories = (profile.categories || []).join(', ');
  const location = profile.locationDetail || countryName || '';
  const rows = [
    profile.bio ? `<div class="info-row profile-info-text">${escapeHtml(profile.bio)}</div>` : '',
    profile.appearance ? `<div class="info-row profile-info-text">${escapeHtml(profile.appearance)}</div>` : '',
    categories ? `<div class="info-row profile-info-fact categories">${icon('categories')}<span>${escapeHtml(categories)}</span></div>` : '',
    profile.birthdate ? `<div class="info-row profile-info-fact birthdate">${icon('birthday')}<span>${escapeHtml(imageTimeLabel({ date: profile.birthdate }))}</span></div>` : '',
    location ? `<div class="info-row profile-info-fact location">${icon('location')}<span>${escapeHtml(location)}</span></div>` : '',
    (profile.webLinks || []).length ? `<div class="info-row profile-info-links">${profile.webLinks.map(linkMarkup).join('')}</div>` : ''
  ].filter(Boolean);
  return `
    <div class="profile-info-body">
      ${renderShowcaseLightBoder()}
      <div class="showcase-slider-panel profile-info-content">
        <div class="profile-info-toolbar">
          <button class="ghost-button" data-action="back-profile">${icon('arrowLeft')} Back</button>
          <h2 class="panel-title">${escapeHtml(displayName)}</h2>
          ${isAdmin() ? `<button class="ghost-button" data-action="edit-profile" data-user="${escapeHtml(profile.userName)}">${icon('edit')} Edit Profile</button>` : ''}
        </div>
        <div class="avatar-xl"><img src="${escapeHtml(avatar)}" alt="${escapeHtml(displayName)}" /></div>
        <div class="profile-info-copy">
          ${profileIdentityListMarkup(profile)}
          ${age || countryName ? `<div class="profile-info-user-line">${age ? `<span class="profile-info-age">${escapeHtml(age)}</span>` : ''}${countryName ? `<span class="profile-flag" title="${escapeHtml(countryName)}" aria-label="${escapeHtml(countryName)}">${countryFlag(countryName)}</span>` : ''}</div>` : ''}
          ${rows.length ? `<div class="info-list">${rows.join('')}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}

function profileIdentityListMarkup(profile) {
  return `
    <h3 class="profile-name">${profileIdentityAliasMarkup(profileDisplayNames(profile))}</h3>
    <p class="profile-meta meta">${profileIdentityAliasMarkup(profileUserNames(profile), '@')}</p>
  `;
}

function profileIdentityAliasMarkup(values = [], prefix = '') {
  const [mainValue, ...aliases] = values;
  if (!mainValue) return '';
  return [
    `<span>${escapeHtml(prefix)}${escapeHtml(mainValue)}</span>`,
    ...aliases.map((value) => `<span class="profile-alias-chip">[ ${escapeHtml(prefix)}${escapeHtml(value)} ]</span>`)
  ].join(' ');
}

function linkMarkup(link) {
  const url = escapeHtml(link.url);
  const platform = escapeHtml(link.platform || 'Link');
  const handle = escapeHtml(handleFromUrl(link.url) || link.platform || 'user link');
  return `<a class="chip chip-link" href="${url}" target="_blank" rel="noreferrer" aria-label="${platform} ${handle}">${icon(profileWebLinkIcon(link.platform), 'icon chip-link-icon')}<span>${handle}</span></a>`;
}

function profileWebLinkIcon(platform) {
  return {
    x: 'linkX',
    bluesky: 'linkBluesky',
    facebook: 'linkFacebook',
    instagram: 'linkInstagram',
    tiktok: 'linkDouyin',
    doyin: 'linkDouyin',
    douyin: 'linkDouyin',
    linktree: 'linkLinktree',
    onlyfans: 'linkOnlyfans',
    fansome: 'linkFansome'
  }[String(platform || '').trim().toLowerCase()] || 'link';
}

function handleFromUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.pathname.split('/').filter(Boolean).pop() || parsed.hostname;
  } catch {
    return url;
  }
}

function renderImageFilters(kind) {
  const filters = imageFilterGroup(kind);
  const showProfileContextFilters = kind !== 'profileDetail';
  return `
    <div class="filter-stack">
      ${showProfileContextFilters ? `${searchInput(kind, filters.query)}` : ''}
      ${showProfileContextFilters ? `${chipRow('Country', kind, 'country', state.data.filters.countries, filters.country)}` : ''}
      ${chipRow('Art', kind, 'art', state.data.filters.art, filters.art)}
      ${chipRow('Tag', kind, 'tag', visibleTags(filters.art), filters.tag)}
      ${chipRow('Web Upload', kind, 'webUpload', state.data.filters.webUpload, filters.webUpload)}
      ${chipRow('Time', kind, 'time', TIME_FILTER_OPTIONS, filters.time)}
      ${renderTimeFilterRows(filters, kind)}
    </div>
  `;
}

function renderTimeFilterRows(filters, kind = 'home') {
  if (filters.time === 'Specific Time') {
    return filterTimeControlRow('Specific Time', timeFilterFieldHtml(filterTimeParts(filters, 'specificDate'), { prefix: 'specificDate', filterKind: kind }));
  }
  if (filters.time === 'Time Range') {
    return filterTimeControlRow('Time Range', `
      <div class="time-range-grid">
        ${timeControlsHtml(filterTimeParts(filters, 'rangeStart'), { label: 'From', prefix: 'rangeStart', filterKind: kind })}
        ${timeControlsHtml(filterTimeParts(filters, 'rangeEnd'), { label: 'To', prefix: 'rangeEnd', filterKind: kind })}
      </div>
    `);
  }
  return '';
}

function filterTimeControlRow(label, controlsHtml) {
  return `
    <div class="chip-row filter-picker-row time-filter-control-row">
      <span>${escapeHtml(label)}</span>
      <div class="filter-picker-body">
        ${controlsHtml}
      </div>
    </div>
  `;
}

function imageFilterGroup(kind) {
  return kind === 'profileDetail' ? state.profileDetailFilters : state.homeFilters;
}

function renderProfileFilters() {
  const filters = state.profileFilters;
  return `
    <div class="filter-stack">
      ${searchInput('profile', filters.query)}
      ${chipRow('Country', 'profile', 'country', state.data.filters.countries, filters.country)}
      ${chipRow('Art', 'profile', 'art', state.data.filters.art, filters.art)}
      ${chipRow('Web Link', 'profile', 'webUpload', state.data.filters.webUpload, filters.webUpload)}
    </div>
  `;
}

function searchInput(kind, value) {
  return `<label class="search-row"><input class="input" data-filter-kind="${kind}" data-filter-field="query" value="${escapeHtml(value)}" placeholder="Search Display Name or User Name" />${icon('search')}</label>`;
}

function chipRow(label, kind, field, rows, active) {
  if (usesFilterPicker(field)) return filterPickerRow(label, kind, field, rows, active);
  const activeValues = filterValues(active);
  const isMulti = isMultiFilterField(field);
  return `
    <div class="chip-row">
      <span>${escapeHtml(label)}</span>
      <div class="chip-list">
        ${field !== 'time' ? `<button type="button" class="chip ${activeValues.length ? '' : 'active'}" data-chip-kind="${kind}" data-chip-field="${field}" data-chip-value="">All</button>` : ''}
        ${(rows || []).map((row) => `<button type="button" class="chip ${isMulti ? activeValues.includes(row) : active === row ? 'active' : ''}" data-chip-kind="${kind}" data-chip-field="${field}" data-chip-value="${escapeHtml(row)}">${escapeHtml(row)}</button>`).join('')}
      </div>
    </div>
  `;
}

function isMultiFilterField(field) {
  return field === 'country' || field === 'tag' || field === 'webUpload' || field === 'art';
}

function usesFilterPicker(field) {
  return field === 'country' || field === 'art' || field === 'tag' || field === 'webUpload' || field === 'time';
}

function filterPickerRow(label, kind, field, rows, active) {
  if (field === 'time') return timeFilterPickerRow(label, kind, rows, active);
  const activeValues = filterValues(active);
  const options = (rows || []).filter((row) => row && row !== 'All');
  const menuOptions = options.filter((row) => !activeValues.includes(row));
  const summary = activeValues.length ? `Add ${label}` : 'All';
  return `
    <div class="chip-row filter-picker-row">
      <span>${escapeHtml(label)}</span>
      <div class="filter-picker-body">
        ${activeValues.length ? `<div class="chip-list filter-active-chip-list">${activeValues.map((value) => activeFilterChip(label, kind, field, value)).join('')}</div>` : ''}
        <details class="app-select filter-chip-picker" data-dropdown-menu>
          <summary class="select app-select-summary"><span data-dropdown-label>${escapeHtml(summary)}</span>${icon('caretDown', 'icon dropdown-caret')}</summary>
          <div class="filter-choice-list filter-dropdown-menu dropdown-menu" data-dropdown-list>
            ${dropdownSearchInput()}
            ${activeValues.length ? `<button type="button" class="dropdown-option" data-chip-kind="${kind}" data-chip-field="${field}" data-chip-value="">All</button>` : ''}
            ${menuOptions.map((row) => `<button type="button" class="dropdown-option" data-chip-kind="${kind}" data-chip-field="${field}" data-chip-value="${escapeHtml(row)}">${escapeHtml(row)}</button>`).join('') || '<span class="dropdown-empty">No records</span>'}
          </div>
        </details>
      </div>
    </div>
  `;
}

function timeFilterPickerRow(label, kind, rows, active) {
  const options = (rows || []).filter(Boolean);
  const selectedValue = active || 'All Time';
  return `
    <div class="chip-row filter-picker-row">
      <span>${escapeHtml(label)}</span>
      <div class="filter-picker-body">
        <details class="app-select filter-chip-picker" data-dropdown-menu>
          <summary class="select app-select-summary"><span data-dropdown-label>${escapeHtml(selectedValue)}</span>${icon('caretDown', 'icon dropdown-caret')}</summary>
          <div class="filter-choice-list filter-dropdown-menu dropdown-menu" data-dropdown-list>
            ${dropdownSearchInput()}
            ${options.map((row) => `<button type="button" class="dropdown-option ${row === selectedValue ? 'active' : ''}" data-chip-kind="${kind}" data-chip-field="time" data-chip-value="${escapeHtml(row)}">${escapeHtml(row)}</button>`).join('') || '<span class="dropdown-empty">No records</span>'}
          </div>
        </details>
      </div>
    </div>
  `;
}

function activeFilterChip(label, kind, field, value) {
  const isWebLinkFilter = field === 'webUpload';
  const chipContent = isWebLinkFilter
    ? icon(profileWebLinkIcon(value), 'icon filter-chip-icon')
    : escapeHtml(value);
  return `
    <span class="chip filter-chip ${isWebLinkFilter ? 'filter-chip-icon-only' : ''} active" title="${escapeHtml(value)}" aria-label="${escapeHtml(value)}">
      ${chipContent}
      <button type="button" class="filter-remove-chip" data-chip-kind="${kind}" data-chip-field="${field}" data-chip-value="${escapeHtml(value)}" aria-label="Remove ${escapeHtml(label)} ${escapeHtml(value)} filter">x</button>
    </span>
  `;
}

function filterValues(value) {
  if (Array.isArray(value)) return value.filter((item) => item && item !== 'All');
  if (!value || value === 'All') return [];
  return [value];
}

function renderSettings() {
  return `
    <section class="page-stack page-stack-setting">
      <section class="panel infor-app-setting-panel">
        <div class="panel-beam" aria-hidden="true"></div>
        ${renderStorageDashboard()}
      </section>
      <section class="two-col settings-two-col resizable-two-col" ${twoColStyle('settings')} data-two-col-layout data-two-col-scope="settings">
        <aside class="panel setting-nav-panel">
          ${renderPanelHeaderBg()}
          <div class="panel-header"><h2 class="panel-title">Setting</h2></div>
          <div class="setting-tabs">
            ${settingTab('trash', 'Trash', 'trash')}
            ${settingTab('filters', 'Filter', 'filter')}
            ${settingTab('security', 'Security', 'lock')}
          </div>
        </aside>
        ${renderTwoColSplitter('settings', true)}
        <section class="panel setting-workspace-panel">
        ${state.settingTab === 'trash' ? renderTrashManager() : ''}
        ${state.settingTab === 'filters' ? renderFilterSettings() : ''}
        ${state.settingTab === 'security' ? renderSecuritySettings() : ''}
        </section>
      </section>
    </section>
  `;
}

function renderStorageDashboard() {
  const rows = [
    ['Total Storage', state.data.summary.totalBytes, state.data.summary.imageFiles + state.data.summary.profileRecords],
    ['Image Storage', state.data.summary.imageBytes, state.data.summary.imageFiles],
    ['Image Metadata', state.data.summary.imageMetadataBytes, state.data.summary.imageRecords],
    ['Profile Metadata', state.data.summary.profileMetadataBytes, state.data.summary.profileRecords],
    ['Trash Storage', state.data.summary.trashBytes, state.data.summary.trashItems]
  ];
  const [total, ...metrics] = rows;
  const trashProfiles = state.data.trash.filter((item) => item.type === 'profile').length;
  const trashImages = state.data.trash.filter((item) => item.type === 'image').length;
  return `
    <div class="storage-dashboard">
      ${renderShowcaseLightBoder()}
      <div class="showcase-slider-panel storage-dashboard-content">
        <div class="storage-summary">
          <div class="storage-pie-chart" aria-hidden="true">
            <span class="pie-image-storage"></span>
            <span class="pie-image-metadata"></span>
            <span class="pie-profile-metadata"></span>
            <span class="pie-trash-storage"></span>
            <span class="storage-pie-hole"></span>
            <strong>${escapeHtml(total[0])}</strong>
            <em>${formatBytes(total[1])}</em>
            <small>${total[2]} Files</small>
          </div>
          <div class="storage-metrics">
            ${metrics.map(([label, bytes, count]) => `
              <div class="storage-metric">
                <strong>${escapeHtml(label)}</strong>
                <span>${formatBytes(bytes)}</span>
                <em>${count} Files</em>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="storage-divider" aria-hidden="true"></div>
        <div class="trash-management-preview">
          <h3>Trash Management Preview</h3>
          <div class="trash-row"><span>Deleted Profiles</span><strong>${trashProfiles}</strong></div>
          <div class="trash-row"><span>Deleted Images</span><strong>${trashImages}</strong></div>
        </div>
        <div class="storage-divider" aria-hidden="true"></div>
        <div class="settings-dashboard-actions">
          <button class="ghost-button" data-action="save-filters">${icon('save')} Save Changes</button>
          <button class="danger-button" data-action="restore-defaults">${icon('refresh')} Restore Default</button>
        </div>
      </div>
    </div>
  `;
}

function settingTab(id, label, iconName) {
  return `<button class="setting-tab ${state.settingTab === id ? 'active' : ''}" data-setting-tab="${id}">${icon(iconName)} ${escapeHtml(label)}</button>`;
}

function renderTrashManager() {
  return `
    <div class="panel-header"><h2 class="panel-title">Trash Management</h2></div>
    <div class="filter-stack">
      ${state.data.trash.map((item) => `
        <div class="trash-row">
          <div><strong>${escapeHtml(item.label)}</strong><div class="meta">${escapeHtml(item.type)} · ${escapeHtml(dateLabel(item.deletedAt))}</div></div>
          <div class="toolbar-left">
            <button class="ghost-button" data-action="restore-trash" data-trash="${escapeHtml(item.id)}">Restore</button>
            <button class="danger-button" data-action="delete-trash" data-trash="${escapeHtml(item.id)}">Delete Forever</button>
          </div>
        </div>
      `).join('') || emptyState('Trash is empty.')}
    </div>
  `;
}

function renderFilterSettings() {
  const { countries, art, tagsByArt, webUpload, contributorRoles } = state.data.filters;
  return `
    <form data-form="filters" class="filter-stack">
      ${settingsChipEditor('Country Presets', 'countries', countries, 'Vietnam, China, South Korea, Japan, Thailand, United States stay prioritized')}
      ${settingsChipEditor('Art Categories', 'art', art, 'Shared by Profile and Image')}
      ${settingsChipEditor('Web Upload Platforms', 'webUpload', webUpload, 'Web link / upload')}
      ${settingsChipEditor('Contributor Roles', 'contributorRoles', contributorRoles || ['Model', 'Artist', 'Photographer'], 'Role labels used by image contributors')}
      <div class="catalog-row settings-chip-editor">
        <strong>Tag Groups</strong>
        <div class="filter-stack">
          ${Object.entries(tagsByArt).map(([name, tags]) => settingsChipEditor(name, `tag:${name}`, tags, 'Tags visible when this Art value is selected')).join('')}
        </div>
      </div>
      <div class="modal-actions"><button class="primary-button" type="submit">${icon('save')} Save Filter Settings</button></div>
    </form>
  `;
}

function settingsChipEditor(title, listName, values, hint = '') {
  return `
    <div class="catalog-row settings-chip-editor">
      <strong>${escapeHtml(title)}</strong>
      <div class="chip-list">
        ${(values || []).map((value) => `
          <span class="chip filter-chip active" data-filter-edit-chip data-filter-list="${escapeHtml(listName)}" data-filter-value="${escapeHtml(value)}" tabindex="0" title="Double-click to edit ${escapeHtml(value)}" aria-label="${escapeHtml(value)} filter record">
            ${escapeHtml(value)}
            <button type="button" class="filter-remove-chip" data-action="confirm-remove-filter-record" data-filter-list="${escapeHtml(listName)}" data-filter-value="${escapeHtml(value)}" aria-label="Remove ${escapeHtml(value)}">x</button>
          </span>
        `).join('')}
        <button type="button" class="chip filter-add-chip" data-action="add-filter-record" data-filter-list="${escapeHtml(listName)}" data-filter-label="${escapeHtml(title)}">+ Add</button>
      </div>
      <span class="meta">${escapeHtml(hint)}</span>
    </div>
  `;
}

function renderSecuritySettings() {
  return `
    <form data-form="security" class="filter-stack">
      <label class="field"><span>Password Type</span>${appSelectControl({
        name: 'targetRole',
        value: 'Administrator',
        options: [['Administrator', 'Administrator Password'], ['Client', 'Client Password']]
      })}</label>
      <label class="field"><span>Current Password</span><input class="input" name="currentPassword" type="password" /></label>
      <label class="field"><span>New Password</span><input class="input" name="newPassword" type="password" /></label>
      <label class="field"><span>Confirm Password</span><input class="input" name="confirmPassword" type="password" /></label>
      <button class="primary-button" type="submit">${icon('lock')} Update Password</button>
    </form>
  `;
}

function filterImages(images, filters) {
  const query = filters.query.trim().toLowerCase();
  const countries = filterValues(filters.country);
  const countryKeys = countries.map(countryKey).filter(Boolean);
  const art = filterValues(filters.art);
  const tags = filterValues(filters.tag);
  const webUpload = filterValues(filters.webUpload);
  return images.filter((image) => {
    const contributors = image.contributors?.map((row) => profileByUser(state.data.profiles, row.userName)).filter(Boolean) || [];
    const authorText = contributors.map(profileIdentitySearchText).join(' ');
    if (query && !authorText.includes(query)) return false;
    if (countryKeys.length && !contributors.some((profile) => countryKeys.includes(countryKey(profile.country)))) return false;
    if (art.length && !art.includes(image.art)) return false;
    if (tags.length && !hasAny(image.tags, tags)) return false;
    if (webUpload.length && !hasAny(image.webUpload, webUpload)) return false;
    if (!matchesTimeFilter(image, filters)) return false;
    return true;
  });
}

function matchesTimeFilter(image, filters) {
  if (!filters.time || filters.time === 'All Time') return true;
  const imageParts = imageTimeParts(image.time || {});
  if (filters.time === 'Specific Time') {
    const target = filterTimeParts(filters, 'specificDate');
    if (!hasTimeParts(target)) return true;
    return timePartsMatch(imageParts, target);
  }
  if (filters.time === 'Time Range') {
    const start = filterTimeParts(filters, 'rangeStart');
    const end = filterTimeParts(filters, 'rangeEnd');
    if (!hasTimeParts(start) && !hasTimeParts(end)) return true;
    const date = timePartsComparableDate(imageParts, 'start');
    if (!date) return false;
    const min = timePartsComparableDate(start, 'start');
    const max = timePartsComparableDate(end, 'end');
    if (min && date < min) return false;
    if (max && date > max) return false;
  }
  return true;
}

function imageDateValue(image) {
  const parts = imageTimeParts(image.time || {});
  const raw = image.time?.date || (parts.year ? `${parts.year}-${parts.month || '01'}-${parts.day || '01'}` : image.createdAt);
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function filterTimeParts(filters, prefix) {
  return {
    year: filters[`${prefix}Year`] || '',
    month: filters[`${prefix}Month`] || '',
    day: filters[`${prefix}Day`] || ''
  };
}

function hasTimeParts(parts = {}) {
  return Boolean(parts.year || parts.month || parts.day);
}

function timePartsMatch(source, target) {
  if (!hasTimeParts(source)) return false;
  if (target.year && source.year !== target.year) return false;
  if (target.month && source.month !== target.month) return false;
  if (target.day && source.day !== target.day) return false;
  return true;
}

function timePartsComparableDate(parts, bound) {
  if (!parts?.year) return '';
  const month = parts.month || (bound === 'end' ? '12' : '01');
  const day = parts.day || (bound === 'end' ? String(new Date(Number(parts.year), Number(month), 0).getDate()).padStart(2, '0') : '01');
  return `${parts.year}-${month}-${day}`;
}

function filterProfiles(profiles) {
  const filters = state.profileFilters;
  const query = filters.query.trim().toLowerCase();
  const countries = filterValues(filters.country);
  const countryKeys = countries.map(countryKey).filter(Boolean);
  const art = filterValues(filters.art);
  const webUpload = filterValues(filters.webUpload);
  return profiles.filter((profile) => {
    if (query && !profileIdentitySearchText(profile).includes(query)) return false;
    if (countryKeys.length && !countryKeys.includes(countryKey(profile.country))) return false;
    if (art.length && !hasAny(profile.art, art)) return false;
    if (webUpload.length && !profile.webLinks?.some((link) => webUpload.includes(link.platform))) return false;
    return true;
  });
}

function hasAny(values = [], selected = []) {
  return selected.some((value) => values.includes(value));
}

function sortImages(images) {
  return [...images].sort((a, b) => {
    if (state.imageSort === 'date-asc') return String(a.createdAt).localeCompare(String(b.createdAt));
    if (state.imageSort === 'author-asc') return primaryDisplayName(displayAuthor(a)).localeCompare(primaryDisplayName(displayAuthor(b)));
    if (state.imageSort === 'author-desc') return primaryDisplayName(displayAuthor(b)).localeCompare(primaryDisplayName(displayAuthor(a)));
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

function sortProfiles(profiles) {
  return [...profiles].sort((a, b) => {
    if (state.profileSort === 'name-asc') return primaryDisplayName(a).localeCompare(primaryDisplayName(b));
    if (state.profileSort === 'name-desc') return primaryDisplayName(b).localeCompare(primaryDisplayName(a));
    return String(b.updatedAt).localeCompare(String(a.updatedAt));
  });
}

function displayAuthor(image) {
  const userName = image.contributors?.[0]?.userName;
  return profileByUser(state.data.profiles, userName);
}

function visibleTags(art) {
  const selectedArt = filterValues(art);
  if (selectedArt.length) return unique(selectedArt.flatMap((name) => state.data.filters.tagsByArt[name] || []));
  return unique(Object.values(state.data.filters.tagsByArt).flat());
}

function resetSliderIndexes() {
  state.imageSlideIndex = randomIndex(state.data.images.length);
  state.profileSlideIndex = randomIndex(state.data.profiles.length);
}

function randomIndex(length) {
  return length ? Math.floor(Math.random() * length) : 0;
}

function normalizeSliderIndex(index, length) {
  if (!length) return 0;
  return ((index % length) + length) % length;
}

function activeSliderKind() {
  if (state.modalImageId) return '';
  if (state.tab === 'home') return 'image';
  if (state.tab === 'profile' && !state.profileId) return 'profile';
  return '';
}

function clearSliderAutoAdvance() {
  if (!sliderAutoTimer) return;
  window.clearInterval(sliderAutoTimer);
  sliderAutoTimer = 0;
}

function syncSliderAutoAdvance() {
  clearSliderAutoAdvance();
  if (!state.data) return;
  const kind = activeSliderKind();
  const length = kind === 'profile' ? state.data.profiles.length : state.data.images.length;
  if (isShowcasePaused(kind)) return;
  if (!kind || length <= 1) return;
  sliderAutoTimer = window.setInterval(() => {
    if (activeSliderKind() !== kind) {
      clearSliderAutoAdvance();
      return;
    }
    moveSlider(kind, 1, { local: true });
  }, SLIDER_AUTO_ADVANCE_MS);
}

function moveSlider(kind, delta, { local = false } = {}) {
  const key = kind === 'profile' ? 'profileSlideIndex' : 'imageSlideIndex';
  const length = kind === 'profile' ? state.data.profiles.length : state.data.images.length;
  state[key] = normalizeSliderIndex(state[key] + delta, length);
  if (local && refreshShowcaseTrack(kind)) return;
  render();
}

function refreshShowcaseTrack(kind) {
  if (!state.data) return false;
  const slider = document.querySelector(`.showcase-slider-${kind}`);
  const track = slider?.querySelector('.showcase-track');
  if (!track) return false;
  const items = kind === 'profile' ? sortProfiles(state.data.profiles) : sortImages(state.data.images);
  if (items.length <= 1) return false;
  const key = kind === 'profile' ? 'profileSlideIndex' : 'imageSlideIndex';
  const index = normalizeSliderIndex(state[key], items.length);
  const offsets = showcaseOffsets(items.length);
  track.innerHTML = offsets.map((offset) => {
    const itemIndex = normalizeSliderIndex(index + offset, items.length);
    const slot = {
      active: offset === 0,
      offset,
      depth: Math.min(Math.abs(offset), 3),
      position: offset < 0 ? 'before' : offset > 0 ? 'after' : 'current'
    };
    if (kind === 'image') return renderImageShowcaseCard(items[itemIndex], slot);
    return renderProfileShowcaseCard(items[itemIndex], slot);
  }).join('');
  bindShowcaseTrackOpeners(track);
  return true;
}

function bindShowcaseTrackOpeners(root) {
  root.querySelectorAll('[data-open-image]').forEach((node) => {
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-menu], [data-slide-control]')) return;
      openImageInfo(node.dataset.openImage, Number(node.dataset.openFileIndex || 0));
    });
  });
  root.querySelectorAll('[data-open-profile]').forEach((node) => {
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-menu], [data-slide-control]')) return;
      navigateRoute({
        tab: 'profile',
        profileId: node.dataset.openProfile,
        modalImageId: ''
      });
    });
  });
}

function isShowcasePaused(kind) {
  if (kind === 'profile') return state.profileShowcasePaused;
  if (kind === 'image') return state.imageShowcasePaused;
  return false;
}

function pauseShowcase(kind) {
  if (kind === 'profile') state.profileShowcasePaused = true;
  if (kind === 'image') state.imageShowcasePaused = true;
}

function toggleFilterPanel(scope) {
  const currentOpen = scope === 'profile' ? state.profileFilterOpen : scope === 'profileDetail' ? state.profileDetailFilterOpen : state.homeFilterOpen;
  setFilterPanelsOpen(!currentOpen);
}

function setFilterPanelsOpen(open) {
  state.homeFilterOpen = open;
  state.profileFilterOpen = open;
  state.profileDetailFilterOpen = open;
  persistUiPreferences();
}

function syncFilterPanelUi() {
  const open = state.homeFilterOpen;
  document.querySelectorAll('[data-two-col-layout][data-two-col-scope="filter"]').forEach((layout) => {
    layout.classList.toggle('filter-collapsed', !open);
    const panel = layout.querySelector('.filter-panel');
    panel?.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) panel?.removeAttribute('inert');
    else panel?.setAttribute('inert', '');
    const splitter = layout.querySelector('[data-two-col-splitter]');
    splitter?.classList.toggle('is-disabled', !open);
    splitter?.setAttribute('tabindex', open ? '0' : '-1');
  });
  document.querySelectorAll('[data-action="toggle-filter"]').forEach((button) => {
    button.classList.toggle('active', open);
    button.setAttribute('aria-pressed', open ? 'true' : 'false');
  });
}

function setContentPerPage(value) {
  state.imagePerPage = value;
  state.profilePerPage = value;
  state.profileDetailImagePerPage = value;
  resetAllPages();
  persistUiPreferences();
}

function setTwoColSidebarWidth(scope, value, { persist = true } = {}) {
  const isSettings = scope === 'settings';
  const width = clampNumber(value, isSettings ? 240 : 260, isSettings ? 520 : 700, isSettings ? 350 : 500);
  if (isSettings) state.twoColSettingsWidth = width;
  else state.twoColFilterWidth = width;
  if (persist) persistUiPreferences();
  return width;
}

function movePage(scope, action, page) {
  const { pageKey } = paginationKeys(scope);
  if (action === 'page-set') state[pageKey] = Math.max(1, page);
  if (action === 'page-prev') state[pageKey] = Math.max(1, state[pageKey] - 1);
  if (action === 'page-next') state[pageKey] = Math.max(1, state[pageKey] + 1);
}

function handleFilterInput(event) {
  const target = event.currentTarget;
  const restoreFilterFocus = document.activeElement === target ? {
    kind: target.dataset.filterKind,
    field: target.dataset.filterField,
    selectionStart: target.selectionStart,
    selectionEnd: target.selectionEnd
  } : null;
  const group = filterGroupForKind(target.dataset.filterKind);
  group[target.dataset.filterField] = target.value;
  resetPageForFilterKind(target.dataset.filterKind);
  render({ restoreFilterFocus });
}

function handleChipClick(event) {
  const target = event.currentTarget;
  const group = filterGroupForKind(target.dataset.chipKind);
  const field = target.dataset.chipField;
  if (isMultiFilterField(field)) {
    group[field] = toggleFilterValue(group[field], target.dataset.chipValue);
    if (field === 'art' && target.dataset.chipKind !== 'profile') {
      const visible = visibleTags(group.art);
      group.tag = filterValues(group.tag).filter((tag) => visible.includes(tag));
    }
  } else {
    group[field] = target.classList.contains('filter-remove-chip') ? defaultSingleFilterValue(field) : target.dataset.chipValue;
  }
  closeDropdownForNode(target);
  resetPageForFilterKind(target.dataset.chipKind);
  render();
}

function handleFilterRecordEditRequest(event) {
  if (event.target.closest('.filter-remove-chip')) return;
  openFilterRecordEditModal(event.currentTarget.dataset.filterList, event.currentTarget.dataset.filterValue);
}

function filterGroupForKind(kind) {
  if (kind === 'profile') return state.profileFilters;
  if (kind === 'profileDetail') return state.profileDetailFilters;
  return state.homeFilters;
}

function resetPageForFilterKind(kind) {
  if (kind === 'profile') state.profilePage = 1;
  else if (kind === 'profileDetail') state.profileDetailImagePage = 1;
  else state.imagePage = 1;
}

function toggleFilterValue(current, value) {
  if (!value || value === 'All') return [];
  const values = filterValues(current);
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function defaultSingleFilterValue(field) {
  return field === 'time' ? 'All Time' : '';
}

function handleViewSizeClick(event) {
  state.tileSize = Number(event.currentTarget.dataset.viewSize);
  resetAllPages();
  persistUiPreferences();
  updateTileSizeUi();
}

function handleTileSizeInput(event) {
  state.tileSize = Number(event.currentTarget.value);
  resetAllPages();
  persistUiPreferences();
  updateTileSizeUi();
}

function updateTileSizeUi() {
  const profileView = profileCardViewState();
  const profileWidth = profileCardWidth(profileView);
  document.querySelectorAll('[data-tile-grid]').forEach((node) => {
    node.style.setProperty('--tile-size', `${state.tileSize}px`);
  });
  document.querySelectorAll('[data-profile-grid]').forEach((node) => {
    node.dataset.profileCardView = profileView;
    node.style.setProperty('--profile-card-width', `${profileWidth}px`);
  });
  document.querySelectorAll('.profile-card').forEach((node) => {
    node.dataset.profileCardView = profileView;
  });
  document.querySelectorAll('[data-tile-size]').forEach((node) => {
    node.value = String(state.tileSize);
  });
  document.querySelectorAll('[data-view-size]').forEach((node) => {
    node.classList.toggle('active', Number(node.dataset.viewSize) === state.tileSize);
  });
}

function handleTwoColSplitterPointerDown(event) {
  if (event.button !== 0) return;
  const splitter = event.currentTarget;
  const layout = splitter.closest('[data-two-col-layout]');
  if (!layout || splitter.classList.contains('is-disabled')) return;
  event.preventDefault();
  const scope = splitter.dataset.splitterScope || layout.dataset.twoColScope || 'filter';
  const rect = layout.getBoundingClientRect();
  const maxByViewport = Math.max(scope === 'settings' ? 240 : 260, rect.width - 320);
  const max = Math.min(scope === 'settings' ? 520 : 700, maxByViewport);

  const resizeTo = (clientX, persist = false) => {
    const width = setTwoColSidebarWidth(scope, clampNumber(clientX - rect.left, scope === 'settings' ? 240 : 260, max, state.twoColFilterWidth), { persist });
    layout.style.setProperty('--two-col-sidebar', `${width}px`);
  };
  const handleMove = (moveEvent) => resizeTo(moveEvent.clientX, false);
  const handleUp = (upEvent) => {
    resizeTo(upEvent.clientX, true);
    document.body.classList.remove('is-resizing-two-col');
    window.removeEventListener('pointermove', handleMove);
    window.removeEventListener('pointerup', handleUp);
    window.removeEventListener('pointercancel', handleUp);
  };

  document.body.classList.add('is-resizing-two-col');
  window.addEventListener('pointermove', handleMove);
  window.addEventListener('pointerup', handleUp);
  window.addEventListener('pointercancel', handleUp);
}

function handleTwoColSplitterKeydown(event) {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const scope = event.currentTarget.dataset.splitterScope || 'filter';
  const key = scope === 'settings' ? 'twoColSettingsWidth' : 'twoColFilterWidth';
  const delta = event.key === 'ArrowRight' ? 24 : -24;
  setTwoColSidebarWidth(scope, state[key] + delta);
  render();
}

function handleSortChange(event) {
  setSortValue(event.currentTarget.dataset.sort, event.currentTarget.value);
  render();
}

function setSortValue(scope, value) {
  if (scope === 'profile') {
    state.profileSort = value;
    state.profilePage = 1;
  }
  if (scope === 'image') {
    state.imageSort = value;
    state.imagePage = 1;
    state.profileDetailImagePage = 1;
  }
  persistUiPreferences();
}

function handlePerPageChange(event) {
  const value = Number(event.currentTarget.value) || 50;
  setContentPerPage(value);
  render();
}

function resetAllPages() {
  state.imagePage = 1;
  state.profilePage = 1;
  state.profileDetailImagePage = 1;
}

function handleShowcasePanelClick(event) {
  if (!isAdmin()) return;
  const showcase = event.currentTarget.dataset.showcase;
  if (!['image', 'profile'].includes(showcase)) return;
  if (event.target.closest('[data-slide-control], [data-showcase-menu]')) return;
  event.preventDefault();
  event.stopPropagation();
  closeOpenDropdownMenus();
  state.showcaseMenu = {
    kind: showcase,
    x: event.clientX,
    y: event.clientY
  };
  render();
}

function handleDocumentClick(event) {
  if (event.target.closest(DROPDOWN_MENU_SELECTOR) || event.target.closest('[data-dropdown-list]') || event.target.closest('[data-showcase-menu]')) return;
  closeOpenDropdownMenus();
  closeShowcaseMenu();
}

function handleDropdownToggle(event) {
  const menu = event.target.closest(DROPDOWN_MENU_SELECTOR);
  if (!menu) return;
  if (!menu.open) {
    returnDropdownList(menu);
    return;
  }
  closeOpenDropdownMenus(menu);
  closeShowcaseMenu();
  mountDropdownLayer(menu);
  positionOpenDropdownMenu(menu);
}

function closeOpenDropdownMenus(except = null) {
  document.querySelectorAll(`${DROPDOWN_MENU_SELECTOR}[open]`).forEach((menu) => {
    if (menu !== except) closeDropdownMenu(menu);
  });
}

function clearDropdownLayer() {
  document.querySelector(`#${DROPDOWN_LAYER_ID}`)?.remove();
}

function mountDropdownLayer(menu) {
  const dropdownLayer = ensureDropdownLayer();
  const list = menu.querySelector(DROPDOWN_MENU_QUERY);
  if (!list || list.parentElement === dropdownLayer) return;
  menu.dataset.dropdownMountId = menu.dataset.dropdownMountId || `dropdown-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  list.dataset.dropdownOwner = menu.dataset.dropdownMountId;
  list.dataset.dropdownOriginalParent = menu.dataset.dropdownMountId;
  dropdownLayer.appendChild(list);
}

function ensureDropdownLayer() {
  let dropdownLayer = document.querySelector(`#${DROPDOWN_LAYER_ID}`);
  if (!dropdownLayer) {
    dropdownLayer = document.createElement('div');
    dropdownLayer.id = DROPDOWN_LAYER_ID;
    dropdownLayer.className = 'dropdown-layer';
    document.body.appendChild(dropdownLayer);
  }
  return dropdownLayer;
}

function dropdownListFor(menu) {
  if (!menu.dataset.dropdownMountId) return menu.querySelector(DROPDOWN_MENU_QUERY);
  return document.querySelector(`[data-dropdown-owner="${menu.dataset.dropdownMountId}"]`) || menu.querySelector(DROPDOWN_MENU_QUERY);
}

function dropdownOwnerMenu(node) {
  const mountedList = node.closest('[data-dropdown-owner]');
  if (mountedList?.dataset.dropdownOwner) {
    return document.querySelector(`[data-dropdown-mount-id="${mountedList.dataset.dropdownOwner}"]`);
  }
  return node.closest(DROPDOWN_MENU_SELECTOR);
}

function setDropdownActiveOption(menu, activeOption, optionSelector = '.dropdown-option') {
  const list = dropdownListFor(menu) || activeOption.closest('[data-dropdown-list]');
  if (!list) return;
  list.querySelectorAll(optionSelector).forEach((optionNode) => {
    const isActive = optionNode === activeOption;
    optionNode.classList.toggle('active', isActive);
    optionNode.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
}

function closeDropdownForNode(node) {
  const menu = dropdownOwnerMenu(node);
  if (menu) closeDropdownMenu(menu);
}

function closeDropdownMenu(menu) {
  returnDropdownList(menu);
  menu.removeAttribute('open');
}

function returnDropdownList(menu) {
  const list = dropdownListFor(menu);
  if (!list || list.parentElement !== document.querySelector(`#${DROPDOWN_LAYER_ID}`)) return;
  resetDropdownSearch(list);
  list.removeAttribute('style');
  list.classList.remove('dropdown-menu-dense');
  menu.appendChild(list);
}

function positionAllOpenDropdownMenus() {
  document.querySelectorAll(`${DROPDOWN_MENU_SELECTOR}[open]`).forEach(positionOpenDropdownMenu);
}

function positionOpenDropdownMenu(menu) {
  const list = dropdownListFor(menu);
  const anchor = menu.querySelector('summary') || menu;
  if (!list || !anchor) return;
  const anchorRect = anchor.getBoundingClientRect();
  const optionCount = list.querySelectorAll('.dropdown-option:not([hidden]), .card-action-item:not([hidden])').length;
  const columns = dropdownColumnCount(optionCount);
  const rows = dropdownRowCount(optionCount, columns);
  const { columnWidth, dense } = dropdownOptionMetrics(optionCount);
  const menuWidth = Math.min(window.innerWidth - DROPDOWN_VIEWPORT_GAP * 2, Math.max(anchorRect.width, columns * columnWidth + 20));
  list.style.setProperty('--dropdown-columns', columns);
  list.style.setProperty('--dropdown-rows', rows);
  list.classList.toggle('dropdown-menu-dense', dense);
  list.style.width = `${menuWidth}px`;
  list.style.maxWidth = `${window.innerWidth - DROPDOWN_VIEWPORT_GAP * 2}px`;
  list.style.maxHeight = `${window.innerHeight - DROPDOWN_VIEWPORT_GAP * 2}px`;
  list.style.visibility = 'hidden';
  list.style.left = '0px';
  list.style.top = '0px';

  const rect = list.getBoundingClientRect();
  const width = Math.min(rect.width || menuWidth, window.innerWidth - DROPDOWN_VIEWPORT_GAP * 2);
  const height = Math.min(rect.height || 0, window.innerHeight - DROPDOWN_VIEWPORT_GAP * 2);
  const left = clampNumber(anchorRect.left, DROPDOWN_VIEWPORT_GAP, window.innerWidth - width - DROPDOWN_VIEWPORT_GAP, DROPDOWN_VIEWPORT_GAP);
  const downTop = anchorRect.bottom + 8;
  const upTop = anchorRect.top - height - 8;
  const top = downTop + height <= window.innerHeight - DROPDOWN_VIEWPORT_GAP
    ? downTop
    : Math.max(DROPDOWN_VIEWPORT_GAP, upTop);

  list.style.left = `${left}px`;
  list.style.top = `${top}px`;
  list.style.visibility = 'visible';
}

function dropdownColumnCount(optionCount) {
  if (optionCount <= 8) return 1;
  const { columnWidth, rowHeight } = dropdownOptionMetrics(optionCount);
  const maxRows = Math.max(6, Math.floor((window.innerHeight - DROPDOWN_VIEWPORT_GAP * 2) / rowHeight));
  const maxColumns = Math.max(1, Math.floor((window.innerWidth - DROPDOWN_VIEWPORT_GAP * 2) / columnWidth));
  return Math.min(maxColumns, Math.max(1, Math.ceil(optionCount / maxRows)));
}

function dropdownRowCount(optionCount, columns) {
  return Math.max(1, Math.ceil(optionCount / Math.max(1, columns)));
}

function dropdownOptionMetrics(optionCount) {
  return optionCount > 80
    ? { columnWidth: 175, rowHeight: 18, dense: true }
    : { columnWidth: 155, rowHeight: 22, dense: false };
}

function closeShowcaseMenu() {
  if (!state.showcaseMenu && !document.querySelector('[data-showcase-menu]')) return;
  state.showcaseMenu = null;
  document.querySelectorAll('[data-showcase-menu]').forEach((menu) => menu.remove());
}

async function handleAction(event) {
  const action = event.currentTarget.dataset.action;
  if (action === 'toggle-filter') {
    toggleFilterPanel(event.currentTarget.dataset.filterScope);
    return syncFilterPanelUi();
  }
  if (action === 'page-prev' || action === 'page-next' || action === 'page-set') {
    movePage(event.currentTarget.dataset.pageScope, action, Number(event.currentTarget.dataset.page || 1));
    return render();
  }
  if (action === 'image-slide-prev') return moveSlider('image', -1, { local: true });
  if (action === 'image-slide-next') return moveSlider('image', 1, { local: true });
  if (action === 'profile-slide-prev') return moveSlider('profile', -1, { local: true });
  if (action === 'profile-slide-next') return moveSlider('profile', 1, { local: true });
  if (action === 'stop-showcase-animation') {
    pauseShowcase(event.currentTarget.dataset.showcaseKind);
    state.showcaseMenu = null;
    clearSliderAutoAdvance();
    return render();
  }
  if (action === 'add-profile') return openProfileForm();
  if (action === 'edit-profile') return openProfileForm(event.currentTarget.dataset.user);
  if (action === 'remove-profile') {
    const userName = event.currentTarget.dataset.user;
    return openConfirmModal({
      title: 'Remove Profile',
      message: 'Xóa profile này vào thùng rác?',
      confirmLabel: 'Move to Trash',
      danger: true,
      onConfirm: async () => {
        state.data = await api(`profiles/${userName}`, { method: 'DELETE', body: {} });
        if (state.profileId === userName) state.profileId = '';
        render();
      }
    });
  }
  if (action === 'add-image') return openImageForm('', event.currentTarget.dataset.profile || '');
  if (action === 'edit-image') return openImageForm(event.currentTarget.dataset.image);
  if (action === 'remove-image') {
    const imageId = event.currentTarget.dataset.image;
    return openConfirmModal({
      title: 'Remove Image',
      message: 'Xóa image này vào thùng rác?',
      confirmLabel: 'Move to Trash',
      danger: true,
      onConfirm: async () => {
        state.data = await api(`images/${imageId}`, { method: 'DELETE', body: {} });
        if (state.modalImageId === imageId) state.modalImageId = '';
        render();
      }
    });
  }
  if (action === 'add-filter-record') return openFilterRecordModal(event.currentTarget.dataset.filterList, event.currentTarget.dataset.filterLabel);
  if (action === 'confirm-remove-filter-record') return openConfirmFilterRecordRemoval(event.currentTarget.dataset.filterList, event.currentTarget.dataset.filterValue);
  if (action === 'remove-filter-record') {
    mutateFilterList(event.currentTarget.dataset.filterList, (values) => values.filter((value) => value !== event.currentTarget.dataset.filterValue));
    closeModal();
    render();
  }
  if (action === 'back-profile') {
    navigateRoute({ tab: 'profile', profileId: '', modalImageId: '' });
  }
  if (action === 'save-filters') {
    document.querySelector('form[data-form="filters"]')?.requestSubmit();
  }
  if (action === 'restore-defaults') {
    return openConfirmModal({
      title: 'Restore Default',
      message: 'Restore default filter settings?',
      confirmLabel: 'Restore',
      danger: false,
      onConfirm: async () => {
        state.data = await api('restore-defaults', { method: 'POST', body: {} });
        toast('Default filters restored.');
        render();
      }
    });
  }
  if (action === 'restore-trash') {
    state.data = await api(`trash/restore/${event.currentTarget.dataset.trash}`, { method: 'POST', body: {} });
    toast('Trash item restored.');
    render();
  }
  if (action === 'delete-trash') {
    const trashId = event.currentTarget.dataset.trash;
    return openConfirmModal({
      title: 'Delete Forever',
      message: 'Delete this item forever? This cannot be undone.',
      confirmLabel: 'Delete Forever',
      danger: true,
      onConfirm: async () => {
        state.data = await api('trash/permanent', { method: 'DELETE', body: { ids: [trashId] } });
        toast('Trash item deleted forever.');
        render();
      }
    });
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const kind = form.dataset.form;
  if (kind === 'filters') {
    state.data = await api('filters', {
      method: 'PUT',
      body: {
        countries: state.data.filters.countries,
        art: state.data.filters.art,
        webUpload: state.data.filters.webUpload,
        contributorRoles: state.data.filters.contributorRoles,
        tagsByArt: state.data.filters.tagsByArt
      }
    });
    toast('Filter settings saved.');
    render();
  }
  if (kind === 'security') {
    try {
      state.data = await api('settings/security', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      toast('Password updated.');
      render();
    } catch (err) {
      toast(err.message);
    }
  }
}

function openFilterRecordModal(listName, label) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <section class="modal-panel compact-modal">
        ${renderShowcaseLightBoder()}
        <div class="showcase-slider-panel modal-panel-surface">
          ${renderPanelHeaderBg()}
          <div class="modal-header">
            <h2 class="panel-title">Add ${escapeHtml(label || 'Record')}</h2>
            <button class="icon-button" data-modal-close>${icon('close')}</button>
          </div>
          <form id="filter-record-form" class="filter-stack">
            <label class="field"><span>Record Name</span><input class="input" name="value" required autofocus /></label>
            <div class="modal-actions">
              <button class="ghost-button" type="button" data-modal-close>Cancel</button>
              <button class="primary-button" type="submit">Add</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  `;
  bindModalClose();
  document.querySelector('#filter-record-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('value');
    mutateFilterList(listName, (values) => unique([...values, String(value || '').trim()]));
    closeModal();
    render();
  });
}

function openFilterRecordEditModal(listName, value) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <section class="modal-panel compact-modal">
        ${renderShowcaseLightBoder()}
        <div class="showcase-slider-panel modal-panel-surface">
          ${renderPanelHeaderBg()}
          <div class="modal-header">
            <h2 class="panel-title">Edit Filter Record</h2>
            <button class="icon-button" data-modal-close>${icon('close')}</button>
          </div>
          <form id="filter-record-edit-form" class="filter-stack">
            <label class="field"><span>Record Name</span><input class="input" name="value" value="${escapeHtml(value)}" required autofocus /></label>
            <div class="modal-actions">
              <button class="ghost-button" type="button" data-modal-close>Cancel</button>
              <button class="primary-button" type="submit">Confirm Edit</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  `;
  bindModalClose();
  const form = document.querySelector('#filter-record-edit-form');
  form.querySelector('[name="value"]')?.select();
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const nextValue = new FormData(event.currentTarget).get('value');
    if (!String(nextValue || '').trim()) {
      toast('Record name is required.');
      return;
    }
    const changed = renameFilterRecordValue(state, listName, value, nextValue);
    closeModal();
    if (changed) toast('Filter record updated.');
    render();
  });
}

function openConfirmFilterRecordRemoval(listName, value) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <section class="modal-panel compact-modal">
        ${renderShowcaseLightBoder()}
        <div class="showcase-slider-panel modal-panel-surface">
          ${renderPanelHeaderBg()}
          <div class="modal-header">
            <h2 class="panel-title">Remove Filter Record</h2>
            <button class="icon-button" data-modal-close>${icon('close')}</button>
          </div>
          <div class="filter-stack">
            <p class="meta">Remove <strong>${escapeHtml(value)}</strong> from Filter Settings?</p>
            <div class="modal-actions">
              <button class="ghost-button" type="button" data-modal-close>Cancel</button>
              <button class="danger-button" type="button" data-action="remove-filter-record" data-filter-list="${escapeHtml(listName)}" data-filter-value="${escapeHtml(value)}">${icon('trash')} Remove</button>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
  bindModalClose();
  modalRoot.querySelectorAll('[data-action]').forEach((node) => node.addEventListener('click', handleAction));
}

function mutateFilterList(listName, mutate) {
  if (!listName) return;
  const filters = state.data.filters;
  if (listName.startsWith('tag:')) {
    const artName = listName.slice(4);
    filters.tagsByArt[artName] = mutate(filters.tagsByArt[artName] || []);
    return;
  }
  filters[listName] = mutate(filters[listName] || []);
  if (listName === 'art') {
    filters.tagsByArt = Object.fromEntries(filters.art.map((name) => [name, filters.tagsByArt[name] || []]));
  }
}

function openProfileForm(userName = '') {
  const profile = userName ? profileByUser(state.data.profiles, userName) : null;
  const isEdit = Boolean(profile);
  const profileCountryOptions = state.data.filters.countries.filter((country) => country !== 'All');
  const profileDisplayNameValues = profileDisplayNames(profile || {});
  const profileUserNameValues = profile ? unique([...profileUserNames(profile), profile.userName]) : profileUserNames({});
  const avatarUserNames = profile ? profileUserNames(profile) : [];
  const selectedProfileCountry = profile?.country
    ? profileCountryOptions.find((country) => countryKey(profile.country) === countryKey(country)) || profileCountryOptions[0] || ''
    : profileCountryOptions[0] || '';
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <section class="modal-panel">
        ${renderShowcaseLightBoder()}
        <div class="showcase-slider-panel modal-panel-surface">
          ${renderPanelHeaderBg()}
          <div class="modal-header">
            <h2 class="panel-title">${isEdit ? 'Edit Profile' : 'New Profile'}</h2>
            <button class="icon-button" data-modal-close>${icon('close')}</button>
          </div>
          <form id="profile-form" class="form-grid">
            <div class="field full">
              <span>Display Name</span>
              <div class="filter-stack profile-identity-list" id="profile-display-name-list">${profileIdentityRowsHtml(profileDisplayNameValues, 'display-name')}</div>
              <button class="ghost-button" type="button" data-add-profile-display-name>${icon('plus')} Add Display Name</button>
            </div>
            <div class="field full">
              <span>User Name</span>
              <div class="filter-stack profile-identity-list" id="profile-user-name-list">${profileIdentityRowsHtml(profileUserNameValues, 'user-name', { readonlyFirst: isEdit })}</div>
              <button class="ghost-button" type="button" data-add-profile-user-name>${icon('plus')} Add User Name</button>
            </div>
            <label class="field full"><span>Bio</span><textarea class="textarea" name="bio">${escapeHtml(profile?.bio || '')}</textarea></label>
            <label class="field"><span>Ngoại hình</span><input class="input" name="appearance" value="${escapeHtml(profile?.appearance || '')}" /></label>
            ${timeControlsHtml(dateStringToParts(profile?.birthdate), { label: 'Birthdate', prefix: 'birthdate' })}
            <label class="field"><span>Country</span>${appSelectControl({
              name: 'country',
              value: selectedProfileCountry,
              options: profileCountryOptions,
              required: true
            })}</label>
            <label class="field"><span>Location detail</span><input class="input" name="locationDetail" value="${escapeHtml(profile?.locationDetail || '')}" /></label>
            <label class="field full"><span>Categories (comma separated)</span><input class="input" name="categories" value="${escapeHtml((profile?.categories || []).join(', '))}" /></label>
            <div class="field full"><span>Art</span><div class="chip-list">${checkboxChips('art', state.data.filters.art, profile?.art || [])}</div></div>
            <div class="field full">
              <span>Web Link</span>
              <div class="filter-stack" id="profile-link-list">${(profile?.webLinks || []).map(profileWebLinkRow).join('')}</div>
              <details class="filter-chip-picker profile-link-picker" data-dropdown-menu>
                <summary class="select app-select-summary"><span>+ Add Link</span>${icon('caretDown', 'icon dropdown-caret')}</summary>
                <div class="filter-choice-list filter-dropdown-menu dropdown-menu" data-dropdown-list>
                  ${dropdownSearchInput()}
                  ${state.data.filters.webUpload.map((platform) => `<button type="button" class="dropdown-option" data-add-profile-link="${escapeHtml(platform)}">${escapeHtml(platform)}</button>`).join('')}
                </div>
              </details>
            </div>
            ${isEdit ? `<label class="field full"><span>Avatar</span>${appSelectControl({
              name: 'avatarImageId',
              value: profile.avatarImageId || '',
              options: [['', 'Auto'], ...state.data.images.filter((image) => image.contributors?.some((row) => avatarUserNames.includes(row.userName))).map((image) => [image.id, image.caption || image.id])]
            })}</label>` : ''}
            <div class="modal-actions full">
              ${isEdit ? `<button class="danger-button" type="button" id="remove-profile">${icon('trash')} Remove</button>` : ''}
              <button class="ghost-button" type="button" data-modal-close>Cancel</button>
              <button class="primary-button" type="submit">${isEdit ? 'Save' : 'Create'}</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  `;
  bindModalClose();
  const profileForm = document.querySelector('#profile-form');
  bindProfileLinkControls(profileForm);
  bindCheckboxChipStates(profileForm);
  bindDateSelectControls(profileForm);
  bindAppSelectControls(profileForm);
  bindDropdownSearchControls(profileForm);
  bindProfileIdentityControls(profileForm);
  document.querySelector('#profile-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const formNode = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const displayNames = readProfileIdentityRows(formNode, 'display-name');
    const userNames = readProfileIdentityRows(formNode, 'user-name');
    const body = {
      displayName: displayNames[0] || '',
      userName: userNames[0] || '',
      displayNames,
      userNames,
      primaryDisplayName: displayNames[0] || '',
      primaryUserName: userNames[0] || '',
      bio: form.get('bio'),
      appearance: form.get('appearance'),
      birthdate: readDateValue(form, 'birthdate'),
      country: form.get('country'),
      locationDetail: form.get('locationDetail'),
      categories: csv(form.get('categories')),
      art: form.getAll('art'),
      webLinks: readProfileLinkRows(event.currentTarget),
      avatarImageId: form.get('avatarImageId') || ''
    };
    try {
      state.data = await api(isEdit ? `profiles/${profile.userName}` : 'profiles', { method: isEdit ? 'PUT' : 'POST', body });
      closeModal();
      toast(isEdit ? 'Đã lưu profile.' : 'Đã tạo profile.');
      render();
    } catch (err) {
      toast(err.message);
    }
  });
  document.querySelector('#remove-profile')?.addEventListener('click', async () => {
    openConfirmModal({
      title: 'Remove Profile',
      message: 'Xóa profile này vào thùng rác?',
      confirmLabel: 'Move to Trash',
      danger: true,
      onConfirm: async () => {
        state.data = await api(`profiles/${profile.userName}`, { method: 'DELETE', body: {} });
        state.profileId = '';
        closeModal();
        render();
      }
    });
  });
}

function profileIdentityRowsHtml(values, type, { readonlyFirst = false } = {}) {
  const rows = values.length ? values : [''];
  return rows.map((value, index) => profileIdentityRowHtml(type, value, readonlyFirst && index === 0, index === 0)).join('');
}

function profileIdentityRowHtml(type, value = '', readonly = false, required = false) {
  const isDisplayName = type === 'display-name';
  const rowAttr = isDisplayName ? 'data-profile-display-name-row' : 'data-profile-user-name-row';
  const inputAttr = isDisplayName ? 'data-profile-display-name' : 'data-profile-user-name';
  const removeAttr = isDisplayName ? 'data-remove-profile-display-name' : 'data-remove-profile-user-name';
  const placeholder = isDisplayName ? 'Display Name' : 'User Name';
  return `
    <div class="profile-identity-row" ${rowAttr}>
      <button class="icon-button profile-identity-drag-handle" type="button" data-profile-identity-drag title="Drag to reorder ${placeholder}" aria-label="Drag to reorder ${placeholder}">${icon('dots', 'icon profile-identity-drag-icon')}</button>
      <input class="input" ${inputAttr} value="${escapeHtml(value)}" placeholder="${placeholder}" ${readonly ? 'readonly' : ''} ${required ? 'required' : ''} />
      <button class="icon-button" type="button" ${removeAttr} title="Remove ${placeholder}">${icon('trash')}</button>
    </div>
  `;
}

function bindProfileIdentityControls(formNode) {
  formNode.querySelector('[data-add-profile-display-name]')?.addEventListener('click', () => {
    const list = formNode.querySelector('#profile-display-name-list');
    list.insertAdjacentHTML('beforeend', profileIdentityRowHtml('display-name'));
    bindProfileIdentityRowControls(formNode);
  });
  formNode.querySelector('[data-add-profile-user-name]')?.addEventListener('click', () => {
    const list = formNode.querySelector('#profile-user-name-list');
    list.insertAdjacentHTML('beforeend', profileIdentityRowHtml('user-name'));
    bindProfileIdentityRowControls(formNode);
  });
  bindProfileIdentityRowControls(formNode);
  bindProfileIdentityListReordering(formNode);
}

function bindProfileIdentityRowControls(formNode) {
  formNode.querySelectorAll('[data-remove-profile-display-name], [data-remove-profile-user-name]').forEach((button) => {
    button.onclick = () => {
      const isDisplayName = button.hasAttribute('data-remove-profile-display-name');
      const rows = formNode.querySelectorAll(isDisplayName ? '[data-profile-display-name-row]' : '[data-profile-user-name-row]');
      if (rows.length <= 1) {
        toast(`${isDisplayName ? 'Display Name' : 'User Name'} cần ít nhất một giá trị`);
        return;
      }
      button.closest(isDisplayName ? '[data-profile-display-name-row]' : '[data-profile-user-name-row]')?.remove();
    };
  });
}

function bindProfileIdentityListReordering(formNode) {
  formNode.querySelectorAll('.profile-identity-list').forEach((list) => {
    if (list.dataset.profileIdentityReorderBound) return;
    list.dataset.profileIdentityReorderBound = 'true';
    list.addEventListener('dragstart', handleProfileIdentityDragStart);
    list.addEventListener('dragover', handleProfileIdentityDragOver);
    list.addEventListener('drop', handleProfileIdentityDrop);
    list.addEventListener('dragend', handleProfileIdentityDragEnd);
    list.addEventListener('pointerdown', handleProfileIdentityPointerDown);
    list.addEventListener('pointermove', handleProfileIdentityPointerMove);
    list.addEventListener('pointerup', handleProfileIdentityPointerEnd);
    list.addEventListener('pointercancel', handleProfileIdentityPointerEnd);
  });
}

function handleProfileIdentityPointerDown(event) {
  const handle = event.target.closest('[data-profile-identity-drag]');
  if (!handle || (event.button !== undefined && event.button !== 0)) return;
  profileIdentityDraggedRow = handle.closest('.profile-identity-row');
  profileIdentityDragList = profileIdentityDraggedRow?.parentElement || null;
  profileIdentityDragPointerId = event.pointerId;
  if (!profileIdentityDraggedRow || !profileIdentityDragList) return;
  profileIdentityDraggedRow.classList.add('dragging');
  handle.setPointerCapture?.(event.pointerId);
  event.preventDefault();
}

function handleProfileIdentityPointerMove(event) {
  if (!profileIdentityDraggedRow || event.pointerId !== profileIdentityDragPointerId) return;
  const targetRow = document.elementFromPoint(event.clientX, event.clientY)?.closest('.profile-identity-row');
  moveProfileIdentityDraggedRow(profileIdentityDragList, targetRow, event.clientY);
  event.preventDefault();
}

function handleProfileIdentityPointerEnd(event) {
  if (profileIdentityDragPointerId !== null && event.pointerId !== profileIdentityDragPointerId) return;
  clearProfileIdentityDragState();
}

function handleProfileIdentityDragStart(event) {
  const handle = event.target.closest('[data-profile-identity-drag]');
  if (!handle) return;
  profileIdentityDraggedRow = handle.closest('.profile-identity-row');
  if (!profileIdentityDraggedRow) return;
  profileIdentityDraggedRow.classList.add('dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', 'profile-identity-row');
}

function handleProfileIdentityDragOver(event) {
  if (!profileIdentityDraggedRow) return;
  const list = event.currentTarget;
  if (profileIdentityDraggedRow.parentElement !== list) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  const targetRow = event.target.closest('.profile-identity-row');
  moveProfileIdentityDraggedRow(list, targetRow, event.clientY);
}

function handleProfileIdentityDrop(event) {
  if (!profileIdentityDraggedRow) return;
  event.preventDefault();
  clearProfileIdentityDragState();
}

function handleProfileIdentityDragEnd() {
  clearProfileIdentityDragState();
}

function moveProfileIdentityDraggedRow(list, targetRow, clientY) {
  if (!list || !targetRow || targetRow === profileIdentityDraggedRow || targetRow.parentElement !== list) return;
  const rect = targetRow.getBoundingClientRect();
  const insertAfter = clientY > rect.top + rect.height / 2;
  list.insertBefore(profileIdentityDraggedRow, insertAfter ? targetRow.nextSibling : targetRow);
}

function clearProfileIdentityDragState() {
  profileIdentityDraggedRow?.classList.remove('dragging');
  profileIdentityDraggedRow = null;
  profileIdentityDragList = null;
  profileIdentityDragPointerId = null;
}

function readProfileIdentityRows(formNode, type) {
  const selector = type === 'display-name' ? '[data-profile-display-name]' : '[data-profile-user-name]';
  return unique([...formNode.querySelectorAll(selector)].map((input) => input.value.trim()));
}

function profileWebLinkRow(link = { platform: 'X', url: '' }) {
  const known = state.data.filters.webUpload.includes(link.platform);
  const platform = known ? link.platform : 'Other';
  const customLabel = platform === 'Other' && link.platform !== 'Other' ? link.platform : '';
  return `
    <div class="profile-link-row" data-profile-link-row>
      <input type="hidden" data-profile-link-platform value="${escapeHtml(platform)}" />
      <label class="field"><span>${escapeHtml(platform)}</span><input class="input" data-profile-link-url value="${escapeHtml(link.url || '')}" placeholder="https://..." /></label>
      ${platform === 'Other' ? `<label class="field"><span>Other Label</span><input class="input" data-profile-link-custom value="${escapeHtml(customLabel)}" placeholder="Custom platform" /></label>` : ''}
      <button class="icon-button" type="button" data-remove-profile-link title="Remove link">${icon('trash')}</button>
    </div>
  `;
}

function bindProfileLinkControls(formNode) {
  const list = formNode.querySelector('#profile-link-list');
  formNode.querySelectorAll('[data-add-profile-link]').forEach((button) => {
    button.addEventListener('click', () => {
      list.insertAdjacentHTML('beforeend', profileWebLinkRow({ platform: button.dataset.addProfileLink, url: '' }));
      closeDropdownForNode(button);
      bindProfileLinkRemoveButtons(list);
    });
  });
  bindProfileLinkRemoveButtons(list);
}

function bindProfileLinkRemoveButtons(list) {
  list.querySelectorAll('[data-remove-profile-link]').forEach((button) => {
    button.onclick = () => button.closest('[data-profile-link-row]').remove();
  });
}

function readProfileLinkRows(formNode) {
  return [...formNode.querySelectorAll('[data-profile-link-row]')].map((row) => {
    const platform = row.querySelector('[data-profile-link-platform]').value;
    const customLabel = row.querySelector('[data-profile-link-custom]')?.value.trim();
    return {
      platform: platform === 'Other' && customLabel ? customLabel : platform,
      url: row.querySelector('[data-profile-link-url]').value.trim()
    };
  }).filter((link) => link.platform && link.url);
}

function initialContributorRows(image, presetProfile) {
  if (image?.contributors?.length) return image.contributors;
  return [{
    role: 'Artist',
    userName: presetProfile || state.data.profiles[0]?.userName || ''
  }];
}

function contributorRowHtml(row) {
  return `
    <div class="toolbar-left" data-contributor-row>
      ${appSelectControl({
        value: row.role || 'Artist',
        options: state.data.filters.contributorRoles || ['Model', 'Artist', 'Photographer'],
        inputAttrs: { 'data-contributor-role': true },
        required: true
      })}
      ${appSelectControl({
        value: row.userName || '',
        options: profileDropdownOptions(),
        inputAttrs: { 'data-contributor-user': true },
        required: true
      })}
      <button class="icon-button" type="button" data-remove-contributor title="Remove role">${icon('trash')}</button>
    </div>
  `;
}

function roleOptions(selected) {
  const roles = state.data.filters.contributorRoles || ['Model', 'Artist', 'Photographer'];
  return roles.map((role) => option(role, role, selected)).join('');
}

function bindContributorControls(formNode) {
  const list = formNode.querySelector('#contributor-list');
  formNode.querySelector('#add-contributor').addEventListener('click', () => {
    list.insertAdjacentHTML('beforeend', contributorRowHtml({ role: 'Artist', userName: state.data.profiles[0]?.userName || '' }));
    bindAppSelectControls(list);
    bindDropdownSearchControls(list);
    bindContributorRemoveButtons(list);
  });
  bindContributorRemoveButtons(list);
}

function bindContributorRemoveButtons(list) {
  list.querySelectorAll('[data-remove-contributor]').forEach((button) => {
    button.onclick = () => {
      const rows = list.querySelectorAll('[data-contributor-row]');
      if (rows.length <= 1) {
        toast('Contributor Role cần ít nhất một Label và Value');
        return;
      }
      button.closest('[data-contributor-row]').remove();
    };
  });
}

function readContributorRows(formNode) {
  return [...formNode.querySelectorAll('[data-contributor-row]')].map((row) => ({
    role: row.querySelector('[data-contributor-role]').value.trim(),
    userName: row.querySelector('[data-contributor-user]').value
  })).filter((row) => row.role && row.userName);
}

function imageStepperHtml() {
  return `
    <div class="image-stepper full" data-image-stepper>
      <div class="image-step active" data-step-target="load"><span>1</span><strong>Load Image</strong></div>
      <div class="image-step" data-step-target="info"><span>2</span><strong>Infor Image</strong></div>
    </div>
  `;
}

function imageFileDropStepHtml() {
  return `
    <section class="image-step-panel full" data-image-step="load">
      <label class="dropzone" data-dropzone>
        <input class="dropzone-input" name="files" type="file" accept="image/*" multiple />
        <span class="dropzone-icon">${icon('image')}</span>
        <strong>Click to upload <span>or drag and drop</span></strong>
        <small>PNG, JPG, WEBP, GIF</small>
        <em data-dropzone-count>No files selected</em>
      </label>
      <div class="modal-actions full">
        <button class="primary-button" type="button" data-image-step-next>Next Step ${icon('arrowRight')}</button>
      </div>
    </section>
  `;
}

function imageTimeParts(time = {}) {
  const dateParts = dateStringToParts(time.date || '');
  return {
    year: String(time.year || dateParts.year || '').trim(),
    month: normalizeTimePart(time.month || dateParts.month, 2),
    day: normalizeTimePart(time.day || dateParts.day, 2)
  };
}

function normalizeTimePart(value, length) {
  const text = String(value || '').trim();
  return text ? text.padStart(length, '0') : '';
}

function timeControlsHtml(time = {}, { label = 'Time', prefix = 'time', filterKind = '' } = {}) {
  return `
    <div class="field full">
      <span>${escapeHtml(label)}</span>
      ${timeSelectGridHtml(time, { prefix, filterKind })}
    </div>
  `;
}

function timeFilterFieldHtml(time = {}, { prefix = 'time', filterKind = '' } = {}) {
  return `
    <div class="field full">
      ${timeSelectGridHtml(time, { prefix, filterKind })}
    </div>
  `;
}

function timeSelectGridHtml(time = {}, { prefix = 'time', filterKind = '' } = {}) {
  const parts = imageTimeParts(time);
  const thisYear = new Date().getFullYear();
  const days = Array.from({ length: 31 }, (_, index) => {
    const value = String(index + 1).padStart(2, '0');
    return [value, value];
  });
  const years = Array.from({ length: thisYear - 1949 }, (_, index) => {
    const value = String(thisYear - index);
    return [value, value];
  });
  const controlMeta = (part) => {
    const field = `${prefix}${part}`;
    if (filterKind) return { filterKind, field };
    return { name: field };
  };
  return `
    <div class="time-select-grid">
      ${dateSelectHtml('Day', days, parts.day, controlMeta('Day'))}
      ${dateSelectHtml('Month', TIME_MONTH_OPTIONS, parts.month, controlMeta('Month'))}
      ${dateSelectHtml('Year', years, parts.year, controlMeta('Year'))}
    </div>
  `;
}

function dateSelectHtml(placeholder, options, selected, meta = {}) {
  const selectedOption = options.find(([value]) => value === selected);
  const label = selectedOption?.[1] || placeholder;
  const inputAttrs = [
    meta.name ? `name="${escapeHtml(meta.name)}"` : '',
    meta.filterKind ? `data-filter-kind="${escapeHtml(meta.filterKind)}"` : '',
    meta.field ? `data-filter-field="${escapeHtml(meta.field)}"` : ''
  ].filter(Boolean).join(' ');
  return `
    <details class="date-select" data-date-select data-dropdown-menu>
      <summary class="select app-select-summary date-select-summary"><span data-date-label>${escapeHtml(label)}</span>${icon('caretDown', 'icon dropdown-caret')}</summary>
      <input type="hidden" data-date-input ${inputAttrs} value="${escapeHtml(selected || '')}" />
      <div class="date-select-menu dropdown-menu" data-dropdown-list>
        ${dropdownSearchInput()}
        <button type="button" class="dropdown-option date-select-option ${selected ? '' : 'active'}" data-date-value="" data-date-label="${escapeHtml(placeholder)}">${escapeHtml(placeholder)}</button>
        ${options.map(([value, optionLabel]) => `<button type="button" class="dropdown-option date-select-option ${selected === value ? 'active' : ''}" data-date-value="${escapeHtml(value)}" data-date-label="${escapeHtml(optionLabel)}">${escapeHtml(optionLabel)}</button>`).join('')}
      </div>
    </details>
  `;
}

function readImageTime(form) {
  return readDateParts(form, 'time');
}

function readDateParts(form, prefix) {
  const parts = {
    year: String(form.get(`${prefix}Year`) || '').trim(),
    month: String(form.get(`${prefix}Month`) || '').trim(),
    day: String(form.get(`${prefix}Day`) || '').trim()
  };
  return { ...parts, date: datePartsValue(parts) };
}

function readDateValue(form, prefix) {
  return readDateParts(form, prefix).date;
}

function dateStringToParts(value = '') {
  const match = String(value || '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!match) return {};
  return { year: match[1] || '', month: match[2] || '', day: match[3] || '' };
}

function datePartsValue(parts) {
  if (!parts.year) return '';
  if (parts.month && parts.day) return `${parts.year}-${parts.month}-${parts.day}`;
  if (parts.month) return `${parts.year}-${parts.month}`;
  return parts.year;
}

function imageTimeLabel(time = {}) {
  const { year, month, day } = imageTimeParts(time);
  if (!year && !month && !day) return 'Unknown';
  const monthName = month ? TIME_MONTH_OPTIONS.find(([value]) => value === month)?.[1] : '';
  return [day, monthName, year].filter(Boolean).join(' ') || 'Unknown';
}

function bindImageStepControls(formNode) {
  const fileInput = formNode.elements.files;
  const countNode = formNode.querySelector('[data-dropzone-count]');
  const dropzone = formNode.querySelector('[data-dropzone]');
  const updateCount = () => {
    const count = fileInput?.files?.length || 0;
    if (countNode) countNode.textContent = count ? `${count} file${count > 1 ? 's' : ''} selected` : 'No files selected';
  };
  const setStep = (step) => {
    formNode.querySelectorAll('[data-image-step]').forEach((panel) => panel.classList.toggle('is-hidden', panel.dataset.imageStep !== step));
    formNode.querySelectorAll('[data-step-target]').forEach((node) => node.classList.toggle('active', node.dataset.stepTarget === step));
  };
  fileInput?.addEventListener('change', updateCount);
  formNode.querySelector('[data-image-step-next]')?.addEventListener('click', () => {
    if (!fileInput?.files?.length) {
      toast('Select at least one image file.');
      return;
    }
    setStep('info');
  });
  formNode.querySelector('[data-image-step-back]')?.addEventListener('click', () => setStep('load'));
  ['dragenter', 'dragover'].forEach((type) => {
    dropzone?.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.add('dragging');
    });
  });
  ['dragleave', 'drop'].forEach((type) => {
    dropzone?.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.remove('dragging');
    });
  });
  dropzone?.addEventListener('drop', (event) => {
    if (fileInput && event.dataTransfer?.files?.length) {
      try {
        fileInput.files = event.dataTransfer.files;
      } catch {
        toast('Use click to upload if this browser blocks drag and drop.');
      }
      updateCount();
    }
  });
}

function bindImageArtTagSync(formNode) {
  const artSelect = formNode.querySelector('[name="art"]');
  const tagList = formNode.querySelector('[data-image-tags]');
  if (!artSelect || !tagList) return;
  artSelect.addEventListener('change', () => {
    const selectedTags = new FormData(formNode).getAll('tags');
    const nextTags = visibleTags(artSelect.value);
    tagList.innerHTML = checkboxChips('tags', nextTags, selectedTags.filter((tag) => nextTags.includes(tag)));
    bindCheckboxChipStates(tagList);
  });
}

function bindAppSelectControls(root) {
  root.querySelectorAll('[data-app-select-value]').forEach((button) => {
    button.addEventListener('click', handleAppSelectOptionClick);
  });
}

function bindDropdownSearchControls(root) {
  root.querySelectorAll('[data-dropdown-search]').forEach((input) => {
    input.addEventListener('input', handleDropdownSearchInput);
  });
}

function handleDropdownSearchInput(event) {
  filterDropdownOptions(event.currentTarget);
}

function filterDropdownOptions(input) {
  const list = input.closest('[data-dropdown-list]');
  if (!list) return;
  const query = normalizeDropdownSearchText(input.value);
  let visibleCount = 0;
  list.querySelectorAll('.dropdown-option').forEach((optionNode) => {
    const matches = !query || normalizeDropdownSearchText(optionNode.textContent).includes(query);
    optionNode.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  list.querySelectorAll('[data-dropdown-empty]').forEach((emptyNode) => {
    emptyNode.hidden = visibleCount > 0;
  });
  const menu = dropdownOwnerMenu(input);
  if (menu?.open) positionOpenDropdownMenu(menu);
}

function resetDropdownSearch(list) {
  const input = list.querySelector('[data-dropdown-search]');
  if (!input || !input.value) return;
  input.value = '';
  list.querySelectorAll('.dropdown-option[hidden]').forEach((optionNode) => {
    optionNode.hidden = false;
  });
  list.querySelectorAll('[data-dropdown-empty]').forEach((emptyNode) => {
    emptyNode.hidden = true;
  });
}

function normalizeDropdownSearchText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function handleAppSelectOptionClick(event) {
  const button = event.currentTarget;
  const value = button.dataset.appSelectValue || '';
  const menu = dropdownOwnerMenu(button);
  const input = menu?.querySelector('[data-app-select-input]');
  const label = menu?.querySelector('[data-dropdown-label]');
  if (!menu || !input || !label) return;
  input.value = value;
  label.textContent = button.textContent.trim();
  setDropdownActiveOption(menu, button, '[data-app-select-value]');
  if (input.dataset.sort) {
    setSortValue(input.dataset.sort, value);
    render();
    return;
  }
  if (input.dataset.perPage) {
    setContentPerPage(value);
    render();
    return;
  }
  input.dispatchEvent(new Event('change', { bubbles: true }));
  closeDropdownMenu(menu);
}

function bindDateSelectControls(root) {
  root.querySelectorAll('[data-date-select]').forEach((select) => {
    const input = select.querySelector('[data-date-input]');
    const label = select.querySelector('[data-date-label]');
    select.querySelectorAll('[data-date-value]').forEach((button) => {
      button.addEventListener('click', () => {
        const value = button.dataset.dateValue || '';
        input.value = value;
        label.textContent = button.dataset.dateLabel || button.textContent;
        setDropdownActiveOption(select, button, '[data-date-value]');
        closeDropdownForNode(button);
        if (input.dataset.filterKind) {
          const group = filterGroupForKind(input.dataset.filterKind);
          group[input.dataset.filterField] = value;
          resetPageForFilterKind(input.dataset.filterKind);
          render();
        }
      });
    });
  });
}

function bindCheckboxChipStates(root) {
  root.querySelectorAll('.chip input[type="checkbox"]').forEach((input) => {
    input.addEventListener('change', () => input.closest('.chip')?.classList.toggle('active', input.checked));
  });
}

function openImageForm(imageId = '', presetProfile = '') {
  const image = imageId ? imageById(state.data.images, imageId) : null;
  const isEdit = Boolean(image);
  const selectedArt = image?.art || state.data.filters.art[0];
  const contributors = initialContributorRows(image, presetProfile);
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <section class="modal-panel">
        ${renderShowcaseLightBoder()}
        <div class="showcase-slider-panel modal-panel-surface">
          ${renderPanelHeaderBg()}
          <div class="modal-header">
            <h2 class="panel-title">${isEdit ? 'Edit Infor Image' : 'New Image'}</h2>
            <button class="icon-button" data-modal-close>${icon('close')}</button>
          </div>
          <form id="image-form" class="form-grid image-form">
            ${isEdit ? '' : imageStepperHtml()}
            ${isEdit ? '' : imageFileDropStepHtml()}
            <section class="image-step-panel full ${isEdit ? '' : 'is-hidden'}" data-image-step="info">
              <div class="field full">
                <span>Contributor Role</span>
                <div class="filter-stack" id="contributor-list">${contributors.map(contributorRowHtml).join('')}</div>
                <button class="ghost-button" type="button" id="add-contributor">${icon('plus')} Add Role</button>
              </div>
              ${timeControlsHtml(image?.time)}
              <label class="field full"><span>Caption</span><textarea class="textarea" name="caption">${escapeHtml(image?.caption || '')}</textarea></label>
              <label class="field"><span>Art</span>${appSelectControl({
                name: 'art',
                value: selectedArt,
                options: state.data.filters.art
              })}</label>
              <div class="field full"><span>Tag</span><div class="chip-list" data-image-tags>${checkboxChips('tags', visibleTags(selectedArt), image?.tags || [])}</div></div>
              <div class="field full"><span>Web Upload</span><div class="chip-list">${checkboxChips('webUpload', state.data.filters.webUpload, image?.webUpload || ['X'])}</div></div>
              <div class="modal-actions full">
                ${isEdit ? `<button class="danger-button" type="button" id="remove-image">${icon('trash')} Remove</button>` : `<button class="ghost-button" type="button" data-image-step-back>${icon('arrowLeft')} Back</button>`}
                <button class="ghost-button" type="button" data-modal-close>Cancel</button>
                <button class="primary-button" type="submit">${isEdit ? 'Save' : 'Create'}</button>
              </div>
            </section>
          </form>
        </div>
      </section>
    </div>
  `;
  bindModalClose();
  const imageForm = document.querySelector('#image-form');
  bindContributorControls(imageForm);
  bindImageArtTagSync(imageForm);
  bindCheckboxChipStates(imageForm);
  bindDateSelectControls(imageForm);
  bindAppSelectControls(imageForm);
  bindDropdownSearchControls(imageForm);
  if (!isEdit) bindImageStepControls(imageForm);
  imageForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formNode = event.currentTarget;
    const form = new FormData(formNode);
    const fileInput = formNode.elements.files;
    const uploads = fileInput ? await Promise.all([...fileInput.files].map(fileToDataUrl)) : [];
    if (!isEdit && !uploads.length) {
      toast('Select at least one image file.');
      return;
    }
    const contributors = readContributorRows(formNode);
    const body = {
      files: uploads,
      contributors,
      caption: form.get('caption'),
      time: readImageTime(form),
      art: form.get('art'),
      tags: form.getAll('tags'),
      webUpload: form.getAll('webUpload')
    };
    try {
      state.data = await api(isEdit ? `images/${image.id}` : 'images', { method: isEdit ? 'PUT' : 'POST', body });
      closeModal();
      toast(isEdit ? 'Đã lưu image metadata.' : 'Đã nhập ảnh vào archive.');
      render();
    } catch (err) {
      toast(err.message);
    }
  });
  document.querySelector('#remove-image')?.addEventListener('click', async () => {
    openConfirmModal({
      title: 'Remove Image',
      message: 'Xóa image này vào thùng rác?',
      confirmLabel: 'Move to Trash',
      danger: true,
      onConfirm: async () => {
        state.data = await api(`images/${image.id}`, { method: 'DELETE', body: {} });
        closeModal();
        render();
      }
    });
  });
}

function openImageInfo(imageId, fileIndex = 0) {
  const image = imageById(state.data.images, imageId);
  if (!image) return;
  state.modalImageId = image.id;
  state.modalFileIndex = Math.min(Math.max(0, Number(fileIndex) || 0), Math.max(0, image.files.length - 1));
  syncUrl();
  renderImageInfoModal(image);
}

function renderImageInfoModal(image) {
  const file = image.files[state.modalFileIndex] || image.files[0];
  const hasMultipleFiles = image.files.length > 1;
  const contributors = image.contributors.map((row) => {
    const profile = profileByUser(state.data.profiles, row.userName);
    const displayName = profile ? primaryDisplayName(profile) : row.userName;
    const userName = profile ? primaryUserName(profile) : row.userName;
    const avatar = profile ? firstImage(imageById(state.data.images, profile.avatarImageId)) || fallbackAvatar(profile) : fallbackAvatar({ displayName: row.userName, userName: row.userName });
    return `
      <div class="image-info-contributor">
        <img class="image-info-contributor-avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(displayName)}" />
        <button class="image-info-contributor-person" type="button" data-image-info-profile="${escapeHtml(row.userName)}">
          <div class="image-info-person-name">${escapeHtml(displayName)}</div>
          <div class="image-info-person-handle">@${escapeHtml(userName)}</div>
        </button>
        <div class="image-info-contributor-role">${escapeHtml(row.role)}</div>
      </div>
    `;
  }).join('');
  const chips = (values = []) => values.filter(Boolean).map((value) => `<span class="image-info-chip">${escapeHtml(value)}</span>`).join('');
  const viewerMeta = [
    chips([image.art]),
    chips(image.tags || []),
    chips(image.webUpload || []),
    hasMultipleFiles ? `<span class="image-info-chip">${state.modalFileIndex + 1} / ${image.files.length}</span>` : ''
  ].filter(Boolean).join('');
  modalRoot.innerHTML = `
    <div class="modal-backdrop image-info-backdrop" data-route-modal>
      <section class="image-info-modal ${state.imageInfoDetailHidden ? 'detail-hidden' : ''}" role="dialog" aria-modal="true" aria-label="Image information">
        <div class="image-info-viewer">
          <button class="icon-button image-info-close" data-modal-close aria-label="Close image information">${icon('close')}</button>
          <button class="icon-button image-info-detail-toggle ${state.imageInfoDetailHidden ? 'is-flipped' : ''}" type="button" data-image-info-detail-toggle aria-label="${state.imageInfoDetailHidden ? 'Show image information' : 'Hide image information'}">${icon('collapsedinfoimage')}</button>
          <div class="modal-image-stage"><img src="${escapeHtml(file.url)}" alt="${escapeHtml(image.caption || image.id)}" draggable="false" /></div>
          ${hasMultipleFiles ? `
            <div class="image-info-file-nav" aria-label="Image group navigation">
              <button class="icon-button" id="prev-file" type="button" aria-label="Previous image">${icon('arrowLeft')}</button>
              <button class="icon-button" id="next-file" type="button" aria-label="Next image">${icon('arrowRight')}</button>
            </div>
          ` : ''}
          <button class="ghost-button image-info-fit-button" type="button" data-zoom-fit hidden>Fit</button>
          <div class="image-info-viewer-meta image-info-chip-row">${viewerMeta}</div>
        </div>
        <aside class="image-info-detail">
          <div class="info-list image-info-list">
            <section class="image-info-contributors" aria-label="Contributors">
              <h2>Contributors</h2>
              ${contributors}
            </section>
            ${image.caption ? `<div class="image-info-record-row image-info-caption">${escapeHtml(image.caption)}</div>` : ''}
            <div class="image-info-record-row">${escapeHtml(imageTimeLabel(image.time))}</div>
          </div>
        </aside>
      </section>
    </div>
  `;
  bindModalClose();
  bindImageInfoViewport();
  bindImageInfoDetailToggle();
  bindImageInfoOutsideClose();
  bindImageInfoProfileLinks();
  document.querySelector('#prev-file')?.addEventListener('click', () => {
    state.modalFileIndex = (state.modalFileIndex - 1 + image.files.length) % image.files.length;
    renderImageInfoModal(image);
  });
  document.querySelector('#next-file')?.addEventListener('click', () => {
    state.modalFileIndex = (state.modalFileIndex + 1) % image.files.length;
    renderImageInfoModal(image);
  });
}

function bindImageInfoDetailToggle() {
  const modal = modalRoot.querySelector('.image-info-modal');
  const button = modalRoot.querySelector('[data-image-info-detail-toggle]');
  if (!modal || !button) return;
  button.addEventListener('click', () => {
    state.imageInfoDetailHidden = !state.imageInfoDetailHidden;
    modal.classList.toggle('detail-hidden', state.imageInfoDetailHidden);
    button.classList.toggle('is-flipped', state.imageInfoDetailHidden);
    button.setAttribute('aria-label', state.imageInfoDetailHidden ? 'Show image information' : 'Hide image information');
  });
}

function bindImageInfoOutsideClose() {
  const backdrop = modalRoot.querySelector('.image-info-backdrop');
  if (!backdrop) return;
  backdrop.addEventListener('click', (event) => {
    if (Date.now() < imageInfoIgnoreBackdropClickUntil) return;
    if (event.target.closest('.modal-image-stage img, .image-info-detail, .image-info-viewer-meta, button, a')) return;
    closeModal();
  });
}

function bindImageInfoProfileLinks() {
  modalRoot.querySelectorAll('[data-image-info-profile]').forEach((node) => {
    node.addEventListener('click', () => {
      navigateRoute({
        tab: 'profile',
        profileId: node.dataset.imageInfoProfile,
        modalImageId: ''
      });
    });
  });
}

function bindImageInfoViewport() {
  const stage = modalRoot.querySelector('.modal-image-stage');
  const image = stage?.querySelector('img');
  const fitButton = modalRoot.querySelector('[data-zoom-fit]');
  if (!stage || !image || !fitButton) return;

  const viewport = {
    scale: 1,
    x: 0,
    y: 0,
    dragging: false,
    lastX: 0,
    lastY: 0
  };

  const clampPan = () => {
    if (viewport.scale <= 1) {
      viewport.x = 0;
      viewport.y = 0;
      return;
    }
    const maxX = Math.max(0, ((image.offsetWidth * viewport.scale) - stage.clientWidth) / 2);
    const maxY = Math.max(0, ((image.offsetHeight * viewport.scale) - stage.clientHeight) / 2);
    viewport.x = Math.min(maxX, Math.max(-maxX, viewport.x));
    viewport.y = Math.min(maxY, Math.max(-maxY, viewport.y));
  };

  const updateViewport = () => {
    if (viewport.scale <= 1.01) {
      viewport.scale = 1;
      viewport.x = 0;
      viewport.y = 0;
    }
    clampPan();
    image.style.transform = `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.scale})`;
    const isZoomed = viewport.scale > 1;
    stage.classList.toggle('is-zoomed', isZoomed);
    fitButton.hidden = !isZoomed;
  };

  const resetViewport = () => {
    viewport.scale = 1;
    viewport.x = 0;
    viewport.y = 0;
    updateViewport();
  };

  stage.addEventListener('wheel', (event) => {
    event.preventDefault();
    viewport.scale = Math.min(5, Math.max(1, viewport.scale * (event.deltaY < 0 ? 1.14 : 0.88)));
    updateViewport();
  }, { passive: false });

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || viewport.scale <= 1) return;
    if (event.target !== image) return;
    event.preventDefault();
    imageInfoIgnoreBackdropClickUntil = Date.now() + 400;
    viewport.dragging = true;
    viewport.lastX = event.clientX;
    viewport.lastY = event.clientY;
    stage.classList.add('is-panning');
    if (event.isTrusted) stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (!viewport.dragging) return;
    viewport.x += event.clientX - viewport.lastX;
    viewport.y += event.clientY - viewport.lastY;
    viewport.lastX = event.clientX;
    viewport.lastY = event.clientY;
    updateViewport();
  });

  const stopPanning = (event) => {
    if (!viewport.dragging) return;
    viewport.dragging = false;
    imageInfoIgnoreBackdropClickUntil = Date.now() + 400;
    stage.classList.remove('is-panning');
    if (event.isTrusted && stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  };

  stage.addEventListener('pointerup', stopPanning);
  stage.addEventListener('pointercancel', stopPanning);
  fitButton.addEventListener('click', resetViewport);
  updateViewport();
}

function openConfirmModal({ title, message, confirmLabel = 'Confirm', danger = true, onConfirm }) {
  closeConfirmModal();
  pendingConfirmAction = onConfirm;
  modalRoot.insertAdjacentHTML('beforeend', `
    <div class="modal-backdrop confirm-backdrop" data-confirm-backdrop>
      <section class="modal-panel compact-modal confirm-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        ${renderShowcaseLightBoder()}
        <div class="showcase-slider-panel modal-panel-surface">
          ${renderPanelHeaderBg()}
          <div class="modal-header">
            <h2 class="panel-title">${escapeHtml(title)}</h2>
            <button class="icon-button" type="button" data-confirm-close aria-label="Close confirmation">${icon('close')}</button>
          </div>
          <div class="confirm-body">
            <p>${escapeHtml(message)}</p>
          </div>
          <div class="modal-actions">
            <button class="ghost-button" type="button" data-confirm-close>Cancel</button>
            <button class="${danger ? 'danger-button' : 'primary-button'}" type="button" data-confirm-submit>${danger ? icon('trash') : icon('refresh')} ${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </section>
    </div>
  `);
  const confirmNode = modalRoot.querySelector('[data-confirm-backdrop]');
  confirmNode.querySelectorAll('[data-confirm-close]').forEach((node) => node.addEventListener('click', closeConfirmModal));
  confirmNode.querySelector('[data-confirm-submit]').addEventListener('click', async (event) => {
    const handler = pendingConfirmAction;
    pendingConfirmAction = null;
    event.currentTarget.disabled = true;
    try {
      await handler?.();
    } catch (err) {
      toast(err.message);
    } finally {
      closeConfirmModal();
    }
  });
}

function closeConfirmModal() {
  modalRoot.querySelector('[data-confirm-backdrop]')?.remove();
  pendingConfirmAction = null;
}

function bindModalClose() {
  modalRoot.querySelectorAll('[data-modal-close]').forEach((node) => node.addEventListener('click', closeModal));
}

function handleDocumentKeydown(event) {
  if (event.key !== 'Escape') return;
  if (modalRoot.querySelector('[data-confirm-backdrop]')) {
    closeConfirmModal();
    return;
  }
  if (modalRoot.childElementCount) closeModal();
}

function closeModal() {
  imageInfoIgnoreBackdropClickUntil = 0;
  closeConfirmModal();
  if (state.modalImageId) {
    state.modalImageId = '';
    syncUrl();
  }
  modalRoot.innerHTML = '';
}

function checkboxChips(name, values, selected = []) {
  return values.map((value) => `
    <label class="chip ${selected.includes(value) ? 'active' : ''}">
      <input type="checkbox" name="${escapeHtml(name)}" value="${escapeHtml(value)}" ${selected.includes(value) ? 'checked' : ''} />
      ${escapeHtml(value)}
    </label>
  `).join('');
}

function appSelectControl({
  value = '',
  options = [],
  name = '',
  placeholder = 'Select',
  className = '',
  inputAttrs = {},
  controlAttrs = {},
  listClass = '',
  required = false
} = {}) {
  const normalizedOptions = normalizeDropdownOptions(options);
  const stringValue = String(value || '');
  const selectedOption = normalizedOptions.find(([optionValue]) => optionValue === stringValue);
  const label = selectedOption?.[1] || placeholder;
  const hiddenAttrs = {
    ...(name ? { name } : {}),
    ...(required ? { required: true } : {}),
    ...inputAttrs
  };
  return `
    <details class="app-select ${escapeHtml(className)}" data-dropdown-menu ${htmlAttrs(controlAttrs)}>
      <summary class="select app-select-summary"><span data-dropdown-label>${escapeHtml(label)}</span>${icon('caretDown', 'icon dropdown-caret')}</summary>
      <input type="hidden" data-app-select-input ${htmlAttrs(hiddenAttrs)} value="${escapeHtml(stringValue)}" />
      <div class="dropdown-menu ${escapeHtml(listClass)}" data-dropdown-list>
        ${dropdownSearchInput()}
        ${normalizedOptions.map(([optionValue, optionLabel]) => `<button type="button" class="dropdown-option ${optionValue === stringValue ? 'active' : ''}" data-app-select-value="${escapeHtml(optionValue)}">${escapeHtml(optionLabel)}</button>`).join('') || '<span class="dropdown-empty">No records</span>'}
      </div>
    </details>
  `;
}

function dropdownSearchInput() {
  return `
    <label class="dropdown-search-row">
      <input class="input dropdown-search-input" type="search" data-dropdown-search placeholder="Search" autocomplete="off" spellcheck="false" />
      ${icon('search', 'icon dropdown-search-icon')}
    </label>
    <span class="dropdown-empty dropdown-search-empty" data-dropdown-empty hidden>No matching records</span>
  `;
}

function normalizeDropdownOptions(options) {
  return (options || []).map((optionItem) => {
    if (Array.isArray(optionItem)) return [String(optionItem[0] ?? ''), String(optionItem[1] ?? optionItem[0] ?? '')];
    return [String(optionItem ?? ''), String(optionItem ?? '')];
  });
}

function htmlAttrs(attrs = {}) {
  return Object.entries(attrs)
    .filter(([, value]) => value !== false && value !== null && value !== undefined && value !== '')
    .map(([name, value]) => value === true ? escapeHtml(name) : `${escapeHtml(name)}="${escapeHtml(value)}"`)
    .join(' ');
}

function profileOptions(selected) {
  return state.data.profiles.map((profile) => option(profile.userName, `${primaryDisplayName(profile)} (@${primaryUserName(profile)})`, selected)).join('');
}

function profileDropdownOptions() {
  return state.data.profiles.map((profile) => [profile.userName, `${primaryDisplayName(profile)} (@${primaryUserName(profile)})`]);
}

function option(value, label, selected) {
  return `<option value="${escapeHtml(value)}" ${selected === value ? 'selected' : ''}>${escapeHtml(label)}</option>`;
}

function emptyState(text) {
  return `<div class="empty-state">${escapeHtml(text)}</div>`;
}

function isAdmin() {
  return state.session?.role === 'Administrator';
}

function csv(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function fallbackAvatar(profile) {
  const label = encodeURIComponent(primaryDisplayName(profile) || primaryUserName(profile) || 'SG');
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 600'%3E%3Crect width='600' height='600' fill='%230b0b0b'/%3E%3Ccircle cx='300' cy='230' r='125' fill='%23191919' stroke='%23f6c542'/%3E%3Ctext x='300' y='360' text-anchor='middle' fill='%23f6c542' font-size='48' font-family='Arial'%3E${label}%3C/text%3E%3C/svg%3E`;
}

function toast(message) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.textContent = message;
  document.body.append(node);
  setTimeout(() => node.remove(), 2600);
}
