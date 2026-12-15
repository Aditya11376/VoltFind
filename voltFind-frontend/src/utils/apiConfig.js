/**
 * Centralized API configuration and URL resolution utility.
 * Normalizes base URLs to prevent double-slash (//) or missing (/api) prefix bugs.
 */

const DEFAULT_DEPLOYED_GATEWAY_API = 'https://voltfind-1.onrender.com/api';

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

  // Local dev/preview uses Vite's /api proxy -> http://localhost:8080
  if (
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    return '/api';
  }

  // Deployed static frontend (Vercel / Netlify) defaults to the Render API Gateway
  return DEFAULT_DEPLOYED_GATEWAY_API;
}

export function getApiEndpoint(endpointPath) {
  const base = getApiBaseUrl();
  const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${base}${cleanPath}`;
}
