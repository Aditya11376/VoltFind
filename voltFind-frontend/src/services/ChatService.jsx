import { getUserLocation } from '../utils/Geolocation.jsx';
import { getApiEndpoint } from '../utils/apiConfig.js';
import { getStoredUser } from '../utils/auth.js';

// Re-export so any consumer can import getUserLocation from ChatService without breakage
export { getUserLocation };

/**
 * Sends a real-time chat message to the Spring Boot backend REST endpoint (/api/chat).
 * @param {string} message - The user's query text
 * @param {Array} history - Previous conversation messages
 * @param {Object} [providedLocation=null] - Optional manual location override { latitude, longitude }
 * @returns {Promise<{ reply: string, action?: { label: string, path: string }, stations?: Array }>}
 */
export async function sendChatMessage(message, history = [], providedLocation = undefined) {
  const rawMessage = typeof message === 'string' ? message.trim() : String(message || '').trim();
  if (!rawMessage) {
    throw new Error("Message cannot be empty.");
  }

  // Automatically fetch current GPS location only if caller did not explicitly pass a result
  let location = providedLocation;
  if (location === undefined) {
    try {
      location = await getUserLocation();
    } catch (e) {
      console.warn("Could not retrieve automatic geolocation:", e);
      location = null;
    }
  }

  // Retrieve logged-in user profile from localStorage if present
  const parsedUser = getStoredUser();
  const userInfo = parsedUser?.name || parsedUser?.username || parsedUser?.email || null;

  // Format message to include user identity context if available
  const safeHistory = Array.isArray(history) ? history : [];
  let effectiveMessage = rawMessage;
  if (userInfo && safeHistory.length <= 1) {
    effectiveMessage = `[User Name: ${userInfo}] ${rawMessage}`;
  }

  // Validate locationDto numbers to satisfy Spring Boot Jakarta constraints
  const hasValidCoords = Boolean(
    location &&
    typeof location.latitude === 'number' &&
    Number.isFinite(location.latitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    typeof location.longitude === 'number' &&
    Number.isFinite(location.longitude) &&
    location.longitude >= -180 &&
    location.longitude <= 180
  );

  const cleanedHistory = safeHistory
    .filter(m => m && !m.isError && m.id !== 'welcome-msg' && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-8)
    .map(m => ({
      sender: m.sender === 'user' ? 'user' : 'model',
      text: m.text.trim()
    }));

  // Exact payload format expected by Spring Boot ChatRequestDto
  const payload = {
    message: effectiveMessage,
    locationDto: hasValidCoords ? {
      latitude: location.latitude,
      longitude: location.longitude
    } : null,
    history: cleanedHistory,
    systemInstruction: "You are VoltFind AI Assistant, helping EV drivers find charging stations and answers."
  };

  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };

  const endpointUrl = getApiEndpoint('/chat');

  let response;
  try {
    response = await fetch(endpointUrl, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(payload)
    });
  } catch (netErr) {
    const networkError = new Error(`Network error: Could not connect to backend at ${endpointUrl}.`);
    networkError.isNetworkError = true;
    networkError.originalError = netErr;
    throw networkError;
  }

  if (!response.ok) {
    let errorDetail = '';
    try {
      const errJson = await response.json();
      if (errJson && typeof errJson === 'object') {
        const rawMsg = String(errJson.errorMessage || errJson.message || errJson.error || '');
        if (rawMsg.includes('Failed to generate content') || rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('rate limit')) {
          errorDetail = 'The AI service was temporarily busy or rate-limited. Please wait a moment and click Retry Request.';
        } else if (errJson.message) {
          errorDetail = errJson.message;
        } else if (errJson.error) {
          errorDetail = errJson.error;
        } else {
          errorDetail = Object.values(errJson).join(', ');
        }
      }
    } catch {
      errorDetail = await response.text().catch(() => '');
    }

    const err = new Error(errorDetail || `Backend responded with error (${response.status})`);
    err.status = response.status;
    err.statusText = response.statusText;
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('json')) {
    const data = await response.json();
    let replyText = data?.reply || data?.response || data?.message || data?.answer || "No reply received from AI.";
    
    // Clean up if backend returns raw 429 error dump
    if (typeof replyText === 'string' && (replyText.includes('429 Too Many Requests') || replyText.includes('RESOURCE_EXHAUSTED') || replyText.includes('rate limit'))) {
      replyText = "⚠️ **AI Quota / Rate Limit Exceeded:** The AI service is temporarily rate-limited. Please wait a few seconds and try again.";
    }

    return {
      reply: replyText,
      action: data?.action || null,
      stations: Array.isArray(data?.stations) ? data.stations : null
    };
  } else {
    const textData = await response.text();
    return {
      reply: textData || "No reply received from backend.",
      action: null,
      stations: null
    };
  }
}

export default sendChatMessage;