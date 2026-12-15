/**
 * Gets the device's current location coordinates via the browser Geolocation API.
 * Tries high-accuracy GPS first, then falls back to standard OS/Wi-Fi accuracy
 * (which resolves reliably on laptops/desktops where GPS hardware is absent).
 *
 * @param {number} [timeoutMs=8000]
 * @returns {Promise<{latitude: number, longitude: number} | null>}
 */
export function getUserLocation(timeoutMs = 8000) {
  return new Promise((resolve) => {
    let settled = false;
    const highAccuracyTimeout = Math.max(2000, Math.round(timeoutMs * 0.55));
    const standardAccuracyTimeout = Math.max(3000, timeoutMs);

    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      resolve(value);
    };

    const hardTimer = setTimeout(() => {
      console.warn('Geolocation timed out before resolving.');
      finish(null);
    }, highAccuracyTimeout + standardAccuracyTimeout + 1000);

    try {
      if (typeof window === 'undefined' || !navigator?.geolocation) {
        finish(null);
        return;
      }

      const handleSuccess = (pos) => {
        const lat = pos?.coords?.latitude;
        const lon = pos?.coords?.longitude;
        if (
          typeof lat === 'number' &&
          Number.isFinite(lat) &&
          typeof lon === 'number' &&
          Number.isFinite(lon)
        ) {
          finish({
            latitude: parseFloat(lat.toFixed(6)),
            longitude: parseFloat(lon.toFixed(6))
          });
        } else {
          finish(null);
        }
      };

      const requestStandardAccuracy = () => {
        navigator.geolocation.getCurrentPosition(
          handleSuccess,
          (err) => {
            console.warn('Standard-accuracy geolocation unavailable:', err?.message || err);
            finish(null);
          },
          { timeout: standardAccuracyTimeout, enableHighAccuracy: false, maximumAge: 300000 }
        );
      };

      const requestPosition = () => {
        navigator.geolocation.getCurrentPosition(
          handleSuccess,
          (err) => {
            // err.code === 1 means PERMISSION_DENIED — don't retry
            if (err?.code === 1) {
              console.warn('Geolocation permission denied by user.');
              finish(null);
              return;
            }
            console.warn(
              'High-accuracy geolocation failed/timed out, retrying with OS/Wi-Fi location:',
              err?.message || err
            );
            requestStandardAccuracy();
          },
          { timeout: highAccuracyTimeout, enableHighAccuracy: true, maximumAge: 60000 }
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

export async function getGeolocationPermissionState() {
  try {
    if (typeof window === 'undefined' || !navigator?.permissions?.query) {
      return 'unknown';
    }
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state;
  } catch {
    return 'unknown';
  }
}

export default getUserLocation;
