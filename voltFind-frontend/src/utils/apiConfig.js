/**
 * Centralized API configuration and URL resolution utility.
 * Normalizes base URLs to prevent double-slash (//) or missing (/api) prefix bugs.
 */

export function getApiBaseUrl() {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    const cleaned = envUrl.trim().replace(/\/+$/, '');
    // If user specified full base like 'http://localhost:8080/api' or relative '/api'
    if (cleaned.endsWith('/api')) {
      return cleaned;
    }
    // If user specified host root like 'http://localhost:8080'
    return `${cleaned}/api`;
  }

  // Default: relative path so Vite dev-server proxy intercepts /api/* requests
  return '/api';
}

export function getApiEndpoint(endpointPath) {
  const base = getApiBaseUrl();
  const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${base}${cleanPath}`;
}
