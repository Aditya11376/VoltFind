/**
 * Centralized API configuration and URL resolution utility.
 * Normalizes base URLs to prevent double-slash (//) or missing (/api) prefix bugs.
 */

const RENDER_GATEWAY_ORIGIN = 'https://voltfind-1.onrender.com';

export function getApiBaseUrl() {
  const isEdgeProxiedHost =
    typeof window !== 'undefined' &&
    (window.location.hostname.endsWith('.vercel.app') ||
      window.location.hostname.endsWith('.netlify.app'));

  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    const cleaned = envUrl.trim().replace(/\/+$/, '');
    const base = cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;

    // On Vercel/Netlify, route default Render gateway traffic through same-origin /api rewrites
    // so browser requests avoid cross-origin CORS preflight blocks.
    if (isEdgeProxiedHost && cleaned.startsWith(RENDER_GATEWAY_ORIGIN)) {
      return '/api';
    }
    return base;
  }

  // Local Vite dev/preview proxies /api -> http://localhost:8080,
  // while Vercel/Netlify rewrite /api/* -> https://voltfind-1.onrender.com/api/*.
  return '/api';
}

export function getApiEndpoint(endpointPath) {
  const base = getApiBaseUrl();
  const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${base}${cleanPath}`;
}
