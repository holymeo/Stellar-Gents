export const SESSION_STORAGE_KEY = 'stellar-gents.session';

const VALID_ROLES = new Set(['Client', 'Administrator']);

export function readStoredSession(storage = defaultStorage()) {
  if (!storage) return null;
  try {
    return normalizeSession(JSON.parse(storage.getItem(SESSION_STORAGE_KEY) || 'null'));
  } catch {
    return null;
  }
}

export function writeStoredSession(session, storage = defaultStorage()) {
  if (!storage) return;
  const normalized = normalizeSession(session);
  if (!normalized) return;
  storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(normalized));
}

export function clearStoredSession(storage = defaultStorage()) {
  storage?.removeItem(SESSION_STORAGE_KEY);
}

function normalizeSession(session) {
  if (!session || session.userId !== 'holymeo') return null;
  if (!VALID_ROLES.has(session.role)) return null;
  if (!session.token || typeof session.token !== 'string') return null;
  return {
    userId: 'holymeo',
    role: session.role,
    token: session.token
  };
}

function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}
