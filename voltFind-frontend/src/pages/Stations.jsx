import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, Zap, Search, AlertCircle, RefreshCw, Cpu, Navigation, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { getUserLocation, getGeolocationPermissionState } from '../utils/Geolocation.jsx'; 
import { getApiEndpoint } from '../utils/apiConfig.js';

// Helper component to fix tile rendering / grey box bugs on load and resize
function MapInvalidator() {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const safeInvalidate = () => {
      try {
        map.invalidateSize();
      } catch (e) {
        console.warn("Map invalidateSize error:", e);
      }
    };
    const timer = setTimeout(safeInvalidate, 250);
    const container = map.getContainer?.();
    let observer;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(safeInvalidate);
      observer.observe(container);
    }
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [map]);
  return null;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Draws a real road route via OSRM GeoJSON (with dashed direct-line fallback and AbortController cleanup)
function RoadRoutingLayer({ userLoc, stationLoc, onRouteInfo }) {
  const map = useMap();
  const userLat = Number(userLoc?.[0]);
  const userLon = Number(userLoc?.[1]);
  const stLat = Number(stationLoc?.lat);
  const stLon = Number(stationLoc?.lng);

  useEffect(() => {
    if (!map) return;

    if (!Number.isFinite(userLat) || !Number.isFinite(userLon) || !Number.isFinite(stLat) || !Number.isFinite(stLon)) {
      return;
    }

    const controller = new AbortController();
    let routeLayer = null;

    async function drawRoute() {
      try {
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${userLon},${userLat};${stLon},${stLat}?overview=full&geometries=geojson`;
        const res = await fetch(osrmUrl, { signal: controller.signal });
        if (!res.ok) throw new Error(`OSRM responded ${res.status}`);
        const json = await res.json();
        const route = json?.routes?.[0];
        const coords = route?.geometry?.coordinates;

        if (controller.signal.aborted) return;

        if (Array.isArray(coords) && coords.length > 1) {
          const latLngs = coords.map(([lon, lat]) => [lat, lon]);
          routeLayer = L.polyline(latLngs, {
            color: '#f59e0b',
            weight: 5,
            opacity: 0.9,
            lineJoin: 'round'
          }).addTo(map);
          map.fitBounds(routeLayer.getBounds(), { padding: [50, 50] });
          onRouteInfo?.({
            distanceKm: (route.distance / 1000).toFixed(1),
            durationMin: Math.max(1, Math.round(route.duration / 60)),
            isFallback: false
          });
          return;
        }
        throw new Error('No road geometry returned');
      } catch (err) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        console.warn("Road routing fallback to direct line:", err?.message || err);
        routeLayer = L.polyline(
          [
            [userLat, userLon],
            [stLat, stLon]
          ],
          {
            color: '#f59e0b',
            weight: 4,
            opacity: 0.8,
            dashArray: '8, 8'
          }
        ).addTo(map);
        map.fitBounds(routeLayer.getBounds(), { padding: [50, 50] });
        onRouteInfo?.({
          distanceKm: haversineKm(userLat, userLon, stLat, stLon).toFixed(1),
          durationMin: null,
          isFallback: true
        });
      }
    }

    drawRoute();

    return () => {
      controller.abort();
      if (routeLayer && map && typeof map.removeLayer === 'function') {
        try {
          map.removeLayer(routeLayer);
        } catch (e) {
          console.warn("Route layer cleanup error", e);
        }
      }
    };
  }, [map, userLat, userLon, stLat, stLon, onRouteInfo]);

  return null;
}

const userPinIcon = L.divIcon({
  className: 'custom-user-marker',
  html: `<div style="background-color: #3b82f6; width: 22px; height: 22px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 20px #3b82f6, 0 0 10px #3b82f6; display: flex; align-items: center; justify-content: center;"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12]
});

const stationPinIcon = L.divIcon({
  className: 'custom-station-marker',
  html: `<div style="background-color: #f59e0b; width: 24px; height: 24px; border-radius: 50%; border: 3px solid #000000; box-shadow: 0 0 22px #f59e0b, 0 0 10px #f59e0b; display: flex; align-items: center; justify-content: center;"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

function MapViewController({ center, bounds }) {
  const map = useMap();
  const centerLat = center?.[0];
  const centerLon = center?.[1];
  const b0Lat = bounds?.[0]?.[0];
  const b0Lon = bounds?.[0]?.[1];
  const b1Lat = bounds?.[1]?.[0];
  const b1Lon = bounds?.[1]?.[1];

  useEffect(() => {
    if (!map) return;
    try {
      if (Number.isFinite(b0Lat) && Number.isFinite(b0Lon) && Number.isFinite(b1Lat) && Number.isFinite(b1Lon)) {
        map.fitBounds([[b0Lat, b0Lon], [b1Lat, b1Lon]], { padding: [50, 50] });
      } else if (Number.isFinite(centerLat) && Number.isFinite(centerLon)) {
        map.flyTo([centerLat, centerLon], 13, { duration: 1.5 });
      }
    } catch (err) {
      console.warn("MapViewController animation error:", err);
    }
  }, [map, centerLat, centerLon, b0Lat, b0Lon, b1Lat, b1Lon]);
  return null;
}

function RemoveAttribution() {
  const map = useMap();
  useEffect(() => {
    try {
      if (map.attributionControl && typeof map.attributionControl.setPrefix === 'function') {
        map.attributionControl.setPrefix('');
      }
      const container = map.getContainer();
      if (container) {
        const elements = container.querySelectorAll('.leaflet-control-attribution');
        elements.forEach(el => el.remove());
      }
    } catch (e) {
      console.warn("Attribution removal error:", e);
    }
  }, [map]);
  return null;
}

const getInitialCachedStations = () => {
  try {
    const cached = localStorage.getItem('ev_cached_nearby_stations_100');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Cache parse error", e);
  }
  return [];
};

export default function Stations() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [stations, setStations] = useState(getInitialCachedStations);
  const [loading, setLoading] = useState(() => getInitialCachedStations().length === 0);
  const [loadingProgress, setLoadingProgress] = useState("Detecting your location & nearby stations...");
  const [error, setError] = useState(null);
  
  const [userLocation, setUserLocation] = useState([28.6139, 77.2090]);
  const [locationName, setLocationName] = useState("Detecting Location...");
  
  const [mapCenter, setMapCenter] = useState([28.6139, 77.2090]);
  const [mapBounds, setMapBounds] = useState(null);
  const [showRoute, setShowRoute] = useState(false);
  const [routeInfo, setRouteInfo] = useState(null);

  const [citySearch, setCitySearch] = useState('');
  const [selectedConnector, setSelectedConnector] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  
  const itemsPerPage = 12;
  const pageParam = parseInt(searchParams.get('page'), 10);
  const requestedPage = (!isNaN(pageParam) && pageParam > 0) ? pageParam : 1;
  const selectedConnectorRef = useRef(selectedConnector);
  useEffect(() => {
    selectedConnectorRef.current = selectedConnector;
  }, [selectedConnector]);

  const handlePageChange = (newPage) => {
    setSearchParams({ page: newPage });
    window.scrollTo({ top: 400, behavior: 'smooth' });
  };

  const resetPageWithoutScroll = () => {
    if (searchParams.get('page') && searchParams.get('page') !== '1') {
      setSearchParams({ page: 1 }, { replace: true });
    }
  };

  // replace=true clears out whatever was cached before storing the new batch
  const saveStationsToCache = useCallback((newItems, replace = false) => {
    try {
      setStations(prev => {
        const safePrev = replace ? [] : (Array.isArray(prev) ? prev : []);
        const safeNew = Array.isArray(newItems) ? newItems : [];
        const combined = [...safePrev, ...safeNew];
        
        const uniqueMap = Array.from(
          new Map(combined.filter(item => item && item.ID != null).map(item => [item.ID, item])).values()
        ).slice(0, 100);
        
        try {
          const lightweightData = uniqueMap.map(st => ({
            ID: st?.ID,
            AddressInfo: {
              Title: st?.AddressInfo?.Title,
              AddressLine1: st?.AddressInfo?.AddressLine1,
              Town: st?.AddressInfo?.Town,
              Postcode: st?.AddressInfo?.Postcode,
              Latitude: st?.AddressInfo?.Latitude,
              Longitude: st?.AddressInfo?.Longitude,
            },
            StatusType: {
              Title: st?.StatusType?.Title,
            },
            Connections: Array.isArray(st?.Connections) ? st.Connections.map(c => ({
              ConnectionType: { Title: c?.ConnectionType?.Title },
              PowerKW: c?.PowerKW,
              Quantity: c?.Quantity
            })) : []
          }));
          
          localStorage.setItem('ev_cached_nearby_stations_100', JSON.stringify(lightweightData));
        } catch (_storageError) {
          console.warn("Could not save stations to localStorage:", _storageError);
        }
        
        return uniqueMap;
      });
    } catch (e) {
      console.warn("Cache saving error:", e);
    }
  }, []);

  // Fetches the 100 nearest stations via backend API
  const fetchNearbyStations = useCallback(async (lat, lon, connectorFilter) => {
    setLoading(true);
    setError(null);
    try {
      const url = getApiEndpoint('/stations/nearby');
      console.log('[stations] Fetching nearest 100 for', lat, lon, 'from', url);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.voltfind+json;v=1.0'
        },
        body: JSON.stringify({
          lat,
          lon,
          connectorType: connectorFilter || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(`Backend responded with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('json')) {
        throw new Error(`Invalid content type from station API: ${contentType}`);
      }

      const data = await res.json();
      console.log('[stations] Received', Array.isArray(data) ? data.length : 0, 'stations for this location');

      if (Array.isArray(data) && data.length > 0) {
        saveStationsToCache(data, true);
      } else {
        setStations([]);
      }
      setLoading(false);
    } catch (err) {
      console.warn('[stations] Fetch failed:', err.message);
      // Keep previously cached stations so the UI doesn't abruptly flash blank
      setStations(prev => (Array.isArray(prev) && prev.length > 0 ? prev : []));
      setError("Could not load nearby stations from server.");
      setLoading(false);
    }
  }, [saveStationsToCache]);

  const [locatingDevice, setLocatingDevice] = useState(false);
  const [locationHint, setLocationHint] = useState(null);
  const mountedRef = useRef(true);

  const resolveLocationAndStations = useCallback(async ({ skipIpFallback = false } = {}) => {
    const fetchIpLocation = async () => {
      setLoadingProgress("GPS unavailable — resolving location by IP...");
      try {
        const url = getApiEndpoint('/location/ip');
        const response = await fetch(url, {
          headers: { 'Accept': 'application/json, */*' }
        });
        if (!response.ok) throw new Error(`IP location request failed: ${response.status}`);

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('json')) {
          throw new Error(`Unexpected non-JSON response: ${contentType}`);
        }

        const data = await response.json();

        if (mountedRef.current && data && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          console.log('[location] IP location success:', data.latitude, data.longitude, data.city);
          setUserLocation([data.latitude, data.longitude]);
          setMapCenter([data.latitude, data.longitude]);
          setMapBounds(null);
          setLocationName(`${data.city || 'Your City'}, ${data.countryCode || ''}`.trim());
          fetchNearbyStations(data.latitude, data.longitude, selectedConnectorRef.current);
          return;
        }
      } catch (err) {
        console.warn('[location] IP location failed:', err.message);
      }

      if (mountedRef.current) {
        console.warn('[location] Falling back to default location (New Delhi)');
        setUserLocation([28.6139, 77.2090]);
        setMapCenter([28.6139, 77.2090]);
        setMapBounds(null);
        setLocationName("New Delhi (Default)");
        fetchNearbyStations(28.6139, 77.2090, selectedConnectorRef.current);
      }
    };

    if (!window.isSecureContext) {
      console.warn(
        '[location] Not a secure context (need HTTPS or localhost) — ' +
        'browser GPS will be unavailable, falling back to IP-based location.'
      );
    }

    setLocatingDevice(true);
    setLocationHint(null);
    setLoadingProgress("Requesting device GPS location...");

    const permState = await getGeolocationPermissionState();
    const gpsLocation = await getUserLocation(10000);

    if (!mountedRef.current) return;
    setLocatingDevice(false);

    if (gpsLocation) {
      const { latitude, longitude } = gpsLocation;
      console.log('[location] Device location success:', latitude, longitude);
      setLocationHint(null);
      setUserLocation([latitude, longitude]);
      setMapCenter([latitude, longitude]);
      setMapBounds(null);
      setLocationName("Current Device Location");
      fetchNearbyStations(latitude, longitude, selectedConnectorRef.current);
      return;
    }

    if (permState === 'denied') {
      setLocationHint("Location permission is blocked in your browser. Allow Location access in the address bar site settings, then click Use Device Location.");
    } else {
      setLocationHint("Could not read device GPS/Wi-Fi location. Showing approximate city instead.");
    }

    if (!skipIpFallback) {
      await fetchIpLocation();
    }
  }, [fetchNearbyStations]);

  useEffect(() => {
    mountedRef.current = true;
    const initTimer = setTimeout(() => {
      resolveLocationAndStations();
    }, 0);
    return () => {
      mountedRef.current = false;
      clearTimeout(initTimer);
    };
  }, [resolveLocationAndStations]);

  const handleUseDeviceLocation = () => {
    resolveLocationAndStations({ skipIpFallback: false });
  };

  const handleConnectorChange = (newConnector) => {
    setSelectedConnector(newConnector);
    resetPageWithoutScroll();
    if (userLocation && userLocation.length === 2) {
      fetchNearbyStations(userLocation[0], userLocation[1], newConnector);
    }
  };

  const handleManualRefresh = () => {
    if (userLocation && userLocation.length === 2) {
      fetchNearbyStations(userLocation[0], userLocation[1], selectedConnector);
    }
  };

  const selectedStation = Array.isArray(stations) ? stations.find(st => st && String(st.ID) === String(id)) : null;

  const filteredStations = Array.isArray(stations) ? stations.filter((station) => {
    if (!station || !station.AddressInfo) return false;
    const info = station.AddressInfo;
    const title = String(info.Title || '').toLowerCase();
    const address = String(info.AddressLine1 || '').toLowerCase();
    const town = String(info.Town || '').toLowerCase();
    
    const query = String(searchTerm || '').toLowerCase().trim();
    const cityQuery = String(citySearch || '').toLowerCase().trim();

    return (query === '' || title.includes(query) || address.includes(query)) &&
           (cityQuery === '' || town.includes(cityQuery));
  }) : [];

  const totalPages = Math.ceil(filteredStations.length / itemsPerPage) || 1;
  const currentPage = Math.min(requestedPage, totalPages);
  const currentStationsList = filteredStations.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col justify-between selection:bg-amber-500 selection:text-black">
      <Navbar />

      <style>{`
        .voltfind-dark-tiles .leaflet-container {
          background-color: #121212 !important;
        }
        .voltfind-dark-tiles .leaflet-tile-pane {
          filter: invert(100%) hue-rotate(180deg) brightness(92%) contrast(92%) saturate(85%);
        }
        .leaflet-bar {
          border: 1px solid #262626 !important;
          border-radius: 12px !important;
          overflow: hidden;
          box-shadow: 0 10px 25px -5px rgb(0 0 0 / 0.6) !important;
        }
        .leaflet-bar a {
          background-color: #121212 !important;
          color: #ffffff !important;
          border-bottom: 1px solid #262626 !important;
        }
        .leaflet-bar a:hover {
          background-color: #262626 !important;
          color: #f59e0b !important;
        }
      `}</style>

      {selectedStation ? (
        <main className="pt-28 px-6 pb-20 max-w-5xl mx-auto w-full">
          <button 
            onClick={() => { 
              setShowRoute(false); 
              setMapBounds(null); 
              navigate('/stations'); 
            }}
            className="mb-8 px-4 py-2.5 bg-[#121212] hover:bg-neutral-800 border border-neutral-800 rounded-xl text-neutral-300 hover:text-white transition flex items-center gap-2 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Stations Grid & Live Map
          </button>

          <div className="bg-[#121212] border border-neutral-800 rounded-3xl p-8 mb-8 shadow-2xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-xs font-bold uppercase tracking-wider mb-3">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> {selectedStation.StatusType?.Title || "Operational"}
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-white">{selectedStation.AddressInfo?.Title || "Charging Station"}</h1>
              </div>
              <span className="text-xs font-mono text-neutral-500 bg-[#1a1a1a] px-3 py-1.5 rounded-xl border border-neutral-800">
                Station ID: {selectedStation.ID}
              </span>
            </div>

            <p className="text-sm text-neutral-400 flex items-start gap-2 mb-2 leading-relaxed">
              <MapPin className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <span>{selectedStation.AddressInfo?.AddressLine1 || "Address unavailable"}, {selectedStation.AddressInfo?.Town || ""} - {selectedStation.AddressInfo?.Postcode || ""}</span>
            </p>
          </div>

          <div className="mb-8">
            <div className="bg-[#121212] border border-neutral-800 rounded-3xl p-6 shadow-xl">
              <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" /> Available Chargers & Ports
              </h3>
              {selectedStation.Connections?.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedStation.Connections.map((conn, idx) => (
                    <div key={idx} className="bg-[#1a1a1a] border border-neutral-800 p-4 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-white">{conn?.ConnectionType?.Title || "Standard EV Port"}</p>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          Power: <span className="text-amber-400 font-mono font-bold">{conn?.PowerKW ? `${conn.PowerKW} kW` : "Fast DC"}</span>
                        </p>
                      </div>
                      <span className="px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-xl text-[10px] font-bold">
                        Qty: {conn?.Quantity || 1}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-neutral-800 text-xs text-neutral-400">
                  Standard Type 2 & CCS Fast Chargers supported.
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#121212] border border-neutral-800 rounded-3xl p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-amber-500" /> Live Radar Map
                </h3>
                {showRoute && routeInfo && (
                  <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-full text-xs font-bold">
                    {routeInfo.distanceKm} km
                    {routeInfo.durationMin ? ` • ~${routeInfo.durationMin} min drive` : ' • Direct line'}
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  if (Number.isFinite(Number(selectedStation.AddressInfo?.Latitude)) && Number.isFinite(Number(selectedStation.AddressInfo?.Longitude))) {
                    const stLat = Number(selectedStation.AddressInfo.Latitude);
                    const stLon = Number(selectedStation.AddressInfo.Longitude);
                    if (showRoute) {
                      setShowRoute(false);
                      setRouteInfo(null);
                      setMapBounds(null);
                      setMapCenter([stLat, stLon]);
                    } else {
                      setShowRoute(true);
                      setMapBounds([
                        [userLocation[0], userLocation[1]],
                        [stLat, stLon]
                      ]);
                    }
                  }
                }}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Navigation className="w-3.5 h-3.5" /> {showRoute ? "Hide Route" : "Show Route from GPS"}
              </button>
            </div>

            <div className="w-full h-96 rounded-2xl overflow-hidden border border-neutral-800 z-0 voltfind-dark-tiles">
              {Number.isFinite(Number(selectedStation.AddressInfo?.Latitude)) && Number.isFinite(Number(selectedStation.AddressInfo?.Longitude)) ? (
                <MapContainer 
                  center={[Number(selectedStation.AddressInfo.Latitude), Number(selectedStation.AddressInfo.Longitude)]} 
                  zoom={14} 
                  style={{ width: '100%', height: '100%' }}
                  zoomControl={true}
                  attributionControl={false}
                >
                  <RemoveAttribution />
                  <MapInvalidator />
                  <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <MapViewController center={[Number(selectedStation.AddressInfo.Latitude), Number(selectedStation.AddressInfo.Longitude)]} bounds={mapBounds} />
                  
                  <Marker position={[userLocation[0], userLocation[1]]} icon={userPinIcon}>
                    <Popup>Your Current Location</Popup>
                  </Marker>

                  <Marker position={[Number(selectedStation.AddressInfo.Latitude), Number(selectedStation.AddressInfo.Longitude)]} icon={stationPinIcon}>
                    <Popup>{selectedStation.AddressInfo.Title}</Popup>
                  </Marker>

                  {showRoute && (
                    <RoadRoutingLayer 
                      userLoc={userLocation} 
                      stationLoc={{ 
                        lat: Number(selectedStation.AddressInfo.Latitude), 
                        lng: Number(selectedStation.AddressInfo.Longitude) 
                      }}
                      onRouteInfo={setRouteInfo}
                    />
                  )}
                </MapContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-neutral-500 text-xs">Coordinates missing</div>
              )}
            </div>
          </div>
        </main>
      ) : id ? (
        <main className="pt-28 px-6 pb-20 max-w-3xl mx-auto w-full flex-1 flex flex-col items-center justify-center text-center">
          {loading ? (
            <div className="py-20 flex flex-col items-center">
              <RefreshCw className="w-10 h-10 text-amber-500 animate-spin mb-4" />
              <p className="text-sm font-bold text-neutral-300">Loading station #{id}...</p>
            </div>
          ) : (
            <div className="bg-[#121212] border border-neutral-800 rounded-3xl p-8 max-w-md w-full shadow-2xl">
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-white mb-2">Station #{id} Not Found</h2>
              <p className="text-xs text-neutral-400 mb-6">
                This charging station was not found in the current nearby results.
              </p>
              <button
                onClick={() => navigate('/stations')}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-xs transition inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Nearby Stations
              </button>
            </div>
          )}
        </main>
      ) : (
        <main className="pt-28 px-6 pb-28 max-w-7xl mx-auto w-full flex-1 flex flex-col">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg text-xs font-bold uppercase tracking-wider mb-2">
                <Navigation className="w-3.5 h-3.5" />{locationName}
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Nearby EV Stations <span className="text-amber-500">Radar</span></h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleUseDeviceLocation}
                disabled={locatingDevice || loading}
                className="px-4 py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 rounded-xl text-black transition cursor-pointer flex items-center gap-2 text-xs font-bold shadow-lg"
              >
                <Navigation className={`w-4 h-4 ${locatingDevice ? 'animate-pulse' : ''}`} />
                {locatingDevice ? 'Locating Device...' : 'Use Device Location'}
              </button>
              <button 
                onClick={handleManualRefresh}
                disabled={loading}
                className="px-4 py-3 bg-[#121212] border border-neutral-800 hover:border-amber-500/50 rounded-xl text-neutral-300 hover:text-amber-400 transition cursor-pointer flex items-center gap-2 text-xs font-bold shadow-lg"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh Nearby
              </button>
            </div>
          </div>

          {locationHint && (
            <div className="mb-4 px-4 py-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>{locationHint}</span>
            </div>
          )}

          <div className="w-full h-96 bg-[#121212] border border-neutral-800 rounded-3xl overflow-hidden mb-8 shadow-2xl relative z-0 voltfind-dark-tiles">
            <div className="absolute top-4 right-4 z-[400] bg-[#0a0a0a]/90 backdrop-blur-md px-4 py-2 border border-neutral-800 rounded-xl text-xs font-bold flex items-center gap-2 text-white shadow-lg">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping"></span> Cached Nodes: {stations.length}/100
            </div>

            <MapContainer 
              center={mapCenter} 
              zoom={11} 
              style={{ width: '100%', height: '100%' }}
              zoomControl={true}
              attributionControl={false}
            >
              <RemoveAttribution />
              <MapInvalidator />
              <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <MapViewController center={mapCenter} bounds={mapBounds} />
              
              <Marker position={[userLocation[0], userLocation[1]]} icon={userPinIcon}>
                <Popup>Your Location</Popup>
              </Marker>

              {filteredStations.map((st, sIdx) => {
                if (!st || !st.AddressInfo) return null;
                const inf = st.AddressInfo;
                const lat = Number(inf.Latitude);
                const lon = Number(inf.Longitude);
                if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
                return (
                  <Marker 
                    key={st.ID || sIdx} 
                    position={[lat, lon]} 
                    icon={stationPinIcon}
                  >
                    <Popup>
                      <div className="p-1 min-w-[160px]">
                        <p className="font-bold text-xs text-neutral-900 mb-0.5">{inf.Title || 'Charging Station'}</p>
                        {inf.Town && <p className="text-[10px] text-neutral-600 mb-2">{inf.Town}</p>}
                        <button
                          type="button"
                          onClick={() => {
                            setShowRoute(false);
                            setRouteInfo(null);
                            navigate(`/stations/${st.ID}`);
                          }}
                          className="w-full py-1.5 px-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-[11px] rounded-lg cursor-pointer"
                        >
                          View Details & Route
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-[#121212] border border-neutral-800 rounded-2xl mb-8 shadow-xl">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                <Search className="w-4 h-4" />
              </span>
              <input 
                type="text"
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); resetPageWithoutScroll(); }}
                placeholder="Search station name..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#1a1a1a] border border-neutral-800 rounded-xl text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 text-xs transition"
              />
            </div>

            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                <MapPin className="w-4 h-4" />
              </span>
              <input 
                type="text"
                value={citySearch}
                onChange={(e) => { setCitySearch(e.target.value); resetPageWithoutScroll(); }}
                placeholder="Filter by city..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#1a1a1a] border border-neutral-800 rounded-xl text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 text-xs transition"
              />
            </div>

            <div>
              <select
                value={selectedConnector}
                onChange={(e) => handleConnectorChange(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#1a1a1a] border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-amber-500 text-xs transition cursor-pointer"
              >
                <option value="">⚡ All Connector Types</option>
                <option value="33">CCS (Type 2) - DC</option>
                <option value="25">Type 2 (AC Socket)</option>
              </select>
            </div>
          </div>

          {loading && stations.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20">
              <RefreshCw className="w-10 h-10 text-amber-500 animate-spin mb-4" />
              <p className="text-sm font-bold text-neutral-300">Scanning nearby stations...</p>
              <p className="text-xs text-neutral-500 mt-2 font-mono">{loadingProgress}</p>
            </div>
          ) : (
            <>
              {currentStationsList.length > 0 && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
                    {currentStationsList.map((station) => {
                      if (!station) return null;
                      const info = station.AddressInfo || {};
                      const connections = Array.isArray(station.Connections) ? station.Connections : [];
                      
                      return (
                        <div 
                          key={station.ID}
                          className="bg-[#121212] border border-neutral-800/80 hover:border-amber-500/40 rounded-3xl p-6 flex flex-col justify-between shadow-xl transition group"
                        >
                          <div>
                            <div className="flex items-center justify-between mb-4">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-[10px] font-bold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> ID: {station.ID}
                              </span>
                            </div>

                            <h3 className="text-lg font-bold text-white group-hover:text-amber-400 transition mb-2 line-clamp-1">
                              {info.Title || "Charging Hub"}
                            </h3>

                            <p className="text-xs text-neutral-400 flex items-start gap-1.5 mb-4 leading-relaxed line-clamp-2">
                              <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                              {info.AddressLine1 || "Address unavailable"}, {info.Town || ""}
                            </p>

                            <div className="bg-[#1a1a1a] border border-neutral-800/80 rounded-2xl p-3 mb-4 flex items-center justify-between text-xs">
                              <span className="text-neutral-400 flex items-center gap-1.5 font-medium">
                                <Zap className="w-3.5 h-3.5 text-amber-500" /> Ports Available:
                              </span>
                              <span className="text-white font-bold font-mono">
                                {connections.length > 0 ? `${connections.length} Connectors` : "Standard DC/AC"}
                              </span>
                            </div>
                          </div>

                          <div className="border-t border-neutral-800/80 pt-4 mt-2">
                            <button 
                              onClick={() => navigate(`/stations/${station.ID}`)}
                              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                            >
                              <Cpu className="w-3.5 h-3.5" /> View Details & Get Route
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#121212] border border-neutral-800 p-5 rounded-2xl">
                    <p className="text-xs text-neutral-400">
                      Showing page <span className="text-white font-bold">{currentPage}</span> of <span className="text-white font-bold">{totalPages}</span>
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="px-4 py-2 bg-[#1a1a1a] border border-neutral-800 hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" /> Previous
                      </button>

                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage >= totalPages}
                        className="px-4 py-2 bg-[#1a1a1a] border border-neutral-800 hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {filteredStations.length === 0 && !loading && (
                <div className="text-center py-20 bg-[#121212] border border-neutral-800 rounded-3xl">
                  <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                  <h3 className="text-sm font-bold text-white mb-2">{error || "No nearby charging stations found"}</h3>
                  {(searchTerm || citySearch || selectedConnector) && (
                    <button
                      onClick={() => {
                        setSearchTerm('');
                        setCitySearch('');
                        if (selectedConnector) {
                          handleConnectorChange('');
                        } else {
                          resetPageWithoutScroll();
                        }
                      }}
                      className="mt-2 px-4 py-2 bg-[#1a1a1a] hover:bg-neutral-800 border border-neutral-800 rounded-xl text-xs font-bold text-amber-400 transition cursor-pointer"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      )}

      <Footer />
    </div>
  );
}
