// utils/geoUtils.js
// Geographic calculations for nearby worker search

const EARTH_RADIUS_KM = 6371;

// ── Haversine distance (km) ───────────────────────────────────────
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R  = EARTH_RADIUS_KM;
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;
  const a  = Math.sin(Δφ/2)**2 + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
  const c  = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return Math.round(R * c * 10) / 10;
};

// ── Bounding box for quick pre-filter ────────────────────────────
const boundingBox = (lat, lon, radiusKm) => {
  const latDelta = radiusKm / EARTH_RADIUS_KM * (180 / Math.PI);
  const lonDelta = radiusKm / EARTH_RADIUS_KM * (180 / Math.PI) / Math.cos(lat * Math.PI / 180);
  return {
    minLat: lat - latDelta,  maxLat: lat + latDelta,
    minLon: lon - lonDelta,  maxLon: lon + lonDelta,
  };
};

// ── Mongo $near query builder ─────────────────────────────────────
const nearQuery = (lon, lat, maxKm = 15, minKm = 0) => ({
  $near: {
    $geometry:    { type: 'Point', coordinates: [lon, lat] },
    $maxDistance: maxKm * 1000,
    $minDistance: minKm * 1000,
  },
});

// ── Sort workers by distance ──────────────────────────────────────
const sortByDistance = (workers, userLat, userLon) =>
  workers
    .map(w => ({
      ...w,
      distance_km: w.location?.coordinates
        ? haversineDistance(userLat, userLon, w.location.coordinates[1], w.location.coordinates[0])
        : 9999,
    }))
    .sort((a, b) => a.distance_km - b.distance_km);

// ── Format distance string ────────────────────────────────────────
const formatDistance = (km) => {
  if (km < 1) return `${Math.round(km * 1000)}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km)}km`;
};

module.exports = { haversineDistance, boundingBox, nearQuery, sortByDistance, formatDistance };
