const TRACKABLE_STATUSES = new Set(['PICKED_UP', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER']);
const TERMINAL_STATUSES = new Set(['DELIVERED', 'CANCELLED', 'DELIVERY_FAILED']);
const STATUS_ORDER = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED_TO_DRIVER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'ARRIVED', 'DELIVERED'];
const ROUTE_STATES = new Set(['ON_ROUTE', 'POSSIBLY_OFF_ROUTE', 'REROUTING']);

function finite(value) { return typeof value === 'number' && Number.isFinite(value); }
function validCoordinate(latitude, longitude) { return finite(latitude) && latitude >= -90 && latitude <= 90 && finite(longitude) && longitude >= -180 && longitude <= 180; }
function normalizeStatus(status) {
  return ({ Preparing: 'PREPARING', Ready: 'READY_FOR_PICKUP', 'Out for delivery': 'OUT_FOR_DELIVERY', Delivered: 'DELIVERED' })[status] || status;
}
function canTransition(from, to) {
  const current = normalizeStatus(from);
  const next = normalizeStatus(to);
  if (current === next) return true;
  if (next === 'CANCELLED' || next === 'DELIVERY_FAILED') return !TERMINAL_STATUSES.has(current);
  if (current === 'OUT_FOR_DELIVERY' && next === 'ARRIVED') return true;
  if (current === 'READY_FOR_PICKUP' && (next === 'PICKED_UP' || next === 'ASSIGNED_TO_DRIVER' || next === 'OUT_FOR_DELIVERY')) return true;
  if (current === 'ASSIGNED_TO_DRIVER' && (next === 'PICKED_UP' || next === 'READY_FOR_PICKUP' || next === 'OUT_FOR_DELIVERY')) return true;
  const fromIndex = STATUS_ORDER.indexOf(current);
  const toIndex = STATUS_ORDER.indexOf(next);
  return fromIndex >= 0 && toIndex === fromIndex + 1;
}
function validateLocation(input) {
  const latitude = Number(input?.latitude);
  const longitude = Number(input?.longitude);
  const accuracy = input?.accuracy == null ? null : Number(input.accuracy);
  const speed = input?.speed == null ? null : Number(input.speed);
  const heading = input?.heading == null ? null : Number(input.heading);
  const recordedAt = input?.recordedAt || input?.timestamp;
  const recordedMs = Date.parse(recordedAt || '');
  if (!validCoordinate(latitude, longitude)) return { error: 'Latitude and longitude must be valid coordinates.' };
  if (accuracy !== null && (!finite(accuracy) || accuracy < 0 || accuracy > 1000)) return { error: 'GPS accuracy is invalid.' };
  if (speed !== null && (!finite(speed) || speed < 0 || speed > 100)) return { error: 'GPS speed is invalid.' };
  if (heading !== null && (!finite(heading) || heading < 0 || heading > 360)) return { error: 'GPS heading is invalid.' };
  if (!Number.isFinite(recordedMs) || Math.abs(Date.now() - recordedMs) > 5 * 60 * 1000) return { error: 'GPS timestamp is too old or invalid.' };
  return { latitude, longitude, accuracy, speed, heading, recordedAt: new Date(recordedMs) };
}
function haversineMeters(lat1, lon1, lat2, lon2) {
  const radius = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function pointToRouteMeters(latitude, longitude, geometry) {
  const coordinates = geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  let nearest = Infinity;
  for (let index = 1; index < coordinates.length; index += 1) {
    const [aLon, aLat] = coordinates[index - 1];
    const [bLon, bLat] = coordinates[index];
    const dx = (bLon - aLon) * Math.cos(latitude * Math.PI / 180);
    const dy = bLat - aLat;
    const denominator = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, (((longitude - aLon) * Math.cos(latitude * Math.PI / 180)) * dx + (latitude - aLat) * dy) / denominator));
    nearest = Math.min(nearest, haversineMeters(latitude, longitude, aLat + t * (bLat - aLat), aLon + t * (bLon - aLon)));
  }
  return nearest;
}
function fallbackRoute(startLatitude, startLongitude, destinationLatitude, destinationLongitude) {
  return { geometry: { type: 'LineString', coordinates: [[startLongitude, startLatitude], [(startLongitude + destinationLongitude) / 2, (startLatitude + destinationLatitude) / 2], [destinationLongitude, destinationLatitude]] }, distanceMeters: Math.round(haversineMeters(startLatitude, startLongitude, destinationLatitude, destinationLongitude)), durationSeconds: Math.max(300, Math.round(haversineMeters(startLatitude, startLongitude, destinationLatitude, destinationLongitude) / 7)) };
}
async function getRoute(startLatitude, startLongitude, destinationLatitude, destinationLongitude) {
  const fallback = fallbackRoute(startLatitude, startLongitude, destinationLatitude, destinationLongitude);
  const token = process.env.MAPBOX_SERVER_TOKEN;
  if (!token) return { ...fallback, source: 'fallback' };
  const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${startLongitude},${startLatitude};${destinationLongitude},${destinationLatitude}?overview=full&geometries=geojson&access_token=${encodeURIComponent(token)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return { ...fallback, source: 'fallback' };
    const body = await response.json();
    const route = body.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return { ...fallback, source: 'fallback' };
    return { geometry: route.geometry, distanceMeters: Math.round(route.distance), durationSeconds: Math.round(route.duration), source: 'mapbox' };
  } catch { return { ...fallback, source: 'fallback' }; }
}
module.exports = { TRACKABLE_STATUSES, TERMINAL_STATUSES, ROUTE_STATES, normalizeStatus, canTransition, validateLocation, validCoordinate, haversineMeters, pointToRouteMeters, getRoute };
