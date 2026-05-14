import assert from 'node:assert/strict';
import {
  routeFromUrl,
  routeToUrl
} from '../js/core/routing.js';
import {
  clearStoredSession,
  readStoredSession,
  writeStoredSession
} from '../js/core/session-storage.js';

function memoryStorage() {
  const rows = new Map();
  return {
    getItem(key) {
      return rows.has(key) ? rows.get(key) : null;
    },
    setItem(key, value) {
      rows.set(key, String(value));
    },
    removeItem(key) {
      rows.delete(key);
    }
  };
}

assert.deepEqual(
  routeFromUrl('http://app.local/profile/kai.morrison?image=holymeoabc123', { isAdmin: true }),
  {
    tab: 'profile',
    profileId: 'kai.morrison',
    settingTab: 'trash',
    modalImageId: 'holymeoabc123'
  }
);

assert.equal(
  routeToUrl({
    tab: 'profile',
    profileId: 'kai.morrison',
    settingTab: 'trash',
    modalImageId: 'holymeoabc123'
  }, { isAdmin: true }),
  '/profile/kai.morrison?image=holymeoabc123'
);

assert.deepEqual(
  routeFromUrl('http://app.local/setting', { isAdmin: true }),
  {
    tab: 'setting',
    profileId: '',
    settingTab: 'trash',
    modalImageId: ''
  }
);

assert.equal(
  routeToUrl({
    tab: 'setting',
    profileId: '',
    settingTab: 'trash',
    modalImageId: ''
  }, { isAdmin: true }),
  '/setting'
);

assert.equal(
  routeToUrl({
    tab: 'setting',
    profileId: '',
    settingTab: 'filters',
    modalImageId: ''
  }, { isAdmin: true }),
  '/setting/filters'
);

assert.deepEqual(
  routeFromUrl('http://app.local/setting/security', { isAdmin: true }),
  {
    tab: 'setting',
    profileId: '',
    settingTab: 'security',
    modalImageId: ''
  }
);

assert.deepEqual(
  routeFromUrl('http://app.local/setting/security', { isAdmin: false }),
  {
    tab: 'home',
    profileId: '',
    settingTab: 'trash',
    modalImageId: ''
  }
);

const storage = memoryStorage();
const adminSession = { userId: 'holymeo', role: 'Administrator', token: 'admin-token' };
writeStoredSession(adminSession, storage);
assert.deepEqual(readStoredSession(storage), adminSession);

clearStoredSession(storage);
assert.equal(readStoredSession(storage), null);

storage.setItem('stellar-gents.session', JSON.stringify({ userId: 'holymeo', role: 'Guest', token: 'bad-token' }));
assert.equal(readStoredSession(storage), null);
