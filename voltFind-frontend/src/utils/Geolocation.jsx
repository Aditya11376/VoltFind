/**
 * Gets user's current GPS location coordinates if permitted by browser.
 * Includes a hard timeout guard so denied/ignored prompts never hang the UI.
 * @param {number} [timeoutMs=5000]
 * @returns {Promise<{latitude: number, longitude: number} | null>}
 */
export function getUserLocation(timeoutMs = 5000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      resolve(value);
    };

    const hardTimer = setTimeout(() => {
      console.warn('Geolocation timed out before resolving.');
      finish(null);
    }, timeoutMs + 500);

    try {
      if (typeof window === 'undefined' || !navigator?.geolocation) {
        finish(null);
        return;
      }

      const requestPosition = () => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos?.coords?.latitude;
            const lon = pos?.coords?.longitude;
            if (typeof lat === 'number' && Number.isFinite(lat) && typeof lon === 'number' && Number.isFinite(lon)) {
              finish({
                latitude: parseFloat(lat.toFixed(6)),
                longitude: parseFloat(lon.toFixed(6))
              });
            } else {
              finish(null);
            }
          },
          (err) => {
            console.warn('Geolocation not granted or unavailable:', err?.message || err);
            finish(null);
          },
          { timeout: timeoutMs, enableHighAccuracy: true, maximumAge: 60000 }
        );
      };

      // Fail fast when permission is already explicitly denied
      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'geolocation' })
          .then((status) => {
            if (status.state === 'denied') {
              finish(null);
            } else {
              requestPosition();
            }
          })
          .catch(() => requestPosition());
      } else {
        requestPosition();
      }
    } catch (e) {
      console.warn('Geolocation exception:', e);
      finish(null);
    }
  });
}

export default getUserLocation;
