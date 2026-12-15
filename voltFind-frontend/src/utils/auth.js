/**
 * Shared authentication session utilities for VoltFind.
 * Safely reads/writes user & token across both current and legacy storage keys.
 */

export function getAuthToken() {
  try {
    return localStorage.getItem('voltfind_token') || localStorage.getItem('token') || null;
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('voltfind_user') || localStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function isUserAuthenticated() {
  return Boolean(getAuthToken() || getStoredUser());
}

export function setAuthSession(token, user) {
  try {
    if (token) {
      localStorage.setItem('voltfind_token', token);
    }
    if (user && typeof user === 'object') {
      localStorage.setItem('voltfind_user', JSON.stringify(user));
      if (user.id != null) {
        localStorage.setItem('userId', String(user.id));
      }
    }
  } catch (e) {
    console.warn('Failed to persist auth session:', e);
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem('voltfind_token');
    localStorage.removeItem('voltfind_user');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userId');
  } catch (e) {
    console.warn('Failed to clear auth session:', e);
  }
}

export function getProfilePath() {
  const user = getStoredUser();
  let storedId = user?.id;
  if (!storedId) {
    try {
      storedId = localStorage.getItem('userId');
    } catch {
      storedId = null;
    }
  }
  return `/profile/u/${storedId || '1'}`;
}
