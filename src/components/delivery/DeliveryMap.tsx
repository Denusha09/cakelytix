import { useCallback, useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { api } from '../../lib/api';

type Coordinate = [number, number];

type DeliveryMapProps = {
  pickup?: Coordinate | null;
  destination: Coordinate;
  driver?: Coordinate | null;
  route?: { type: string; coordinates: Coordinate[] } | null;
  driverLabel?: string;
  trackingActive: boolean;
};

export default function DeliveryMap({ pickup, destination, driver, route, driverLabel, trackingActive }: DeliveryMapProps) {
  const [token, setToken] = useState<string | null>(import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN || null);
  const [configLoading, setConfigLoading] = useState(!token);
  const [mapError, setMapError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const driverMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const destinationMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const animationRef = useRef<number | null>(null);
  const previousDriverRef = useRef<Coordinate | null>(null);
  const latestDestinationRef = useRef<Coordinate | null>(null);
  const latestDriverRef = useRef<Coordinate | null>(null);
  const latestDriverLabelRef = useRef<string | undefined>(driverLabel);
  const latestTrackingActiveRef = useRef(trackingActive);
  const initialFitDoneRef = useRef(false);

  useEffect(() => {
    if (token) return;
    api<{ mapboxPublicToken: string | null }>('/public-config')
      .then((config) => setToken(config.mapboxPublicToken || null))
      .catch(() => setToken(null))
      .finally(() => setConfigLoading(false));
  }, [token]);

  const hasValidDestination = isValidLngLat(destination);
  const hasValidPickup = isValidLngLat(pickup);
  const hasValidDriver = isValidLngLat(driver);
  const destinationLongitude = hasValidDestination ? destination[0] : null;
  const destinationLatitude = hasValidDestination ? destination[1] : null;
  const pickupLongitude = hasValidPickup ? pickup[0] : null;
  const pickupLatitude = hasValidPickup ? pickup[1] : null;
  const driverLongitude = hasValidDriver ? driver[0] : null;
  const driverLatitude = hasValidDriver ? driver[1] : null;

  const updateDriverMarker = useCallback((map: mapboxgl.Map, currentDriver: Coordinate, label?: string) => {
    const prior = previousDriverRef.current || currentDriver;
    previousDriverRef.current = currentDriver;
    if (!driverMarkerRef.current) {
      const element = document.createElement('div');
      element.className = 'delivery-driver-marker';
      element.title = label || 'Delivery partner';
      driverMarkerRef.current = new mapboxgl.Marker({ element }).setLngLat(prior).addTo(map);
    } else {
      const element = driverMarkerRef.current.getElement();
      element.title = label || 'Delivery partner';
    }
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    if (prior[0] === currentDriver[0] && prior[1] === currentDriver[1]) {
      driverMarkerRef.current?.setLngLat(currentDriver);
      return;
    }
    const start = performance.now();
    const duration = 1800;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = progress * (2 - progress);
      driverMarkerRef.current?.setLngLat([
        prior[0] + (currentDriver[0] - prior[0]) * eased,
        prior[1] + (currentDriver[1] - prior[1]) * eased,
      ]);
      if (progress < 1) animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
  }, []);

  useEffect(() => {
    latestDestinationRef.current = hasValidDestination ? destination : null;
    latestDriverRef.current = hasValidDriver ? driver : null;
    latestDriverLabelRef.current = driverLabel;
    latestTrackingActiveRef.current = trackingActive;
  }, [destination, driver, driverLabel, hasValidDestination, hasValidDriver, trackingActive]);

  useEffect(() => {
    if (!containerRef.current || !token || !hasValidDestination || mapRef.current) return undefined;
    const initialDestination = latestDestinationRef.current;
    if (!initialDestination) return undefined;
    mapboxgl.accessToken = token;
    setMapError('');
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: initialDestination,
      zoom: 12,
    });
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.on('error', (event) => {
      setMapError(event.error?.message || 'Mapbox could not load this map.');
    });
    map.on('load', () => {
      const latestDriver = latestDriverRef.current;
      if (latestDriver && latestTrackingActiveRef.current) {
        updateDriverMarker(map, latestDriver, latestDriverLabelRef.current);
      }
    });
    mapRef.current = map;
    destinationMarkerRef.current = new mapboxgl.Marker({ color: '#15803d' }).setLngLat(initialDestination).addTo(map);
    return () => {
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
      driverMarkerRef.current?.remove();
      destinationMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      driverMarkerRef.current = null;
      destinationMarkerRef.current = null;
      previousDriverRef.current = null;
      latestDriverRef.current = null;
      latestDriverLabelRef.current = undefined;
      initialFitDoneRef.current = false;
    };
  }, [hasValidDestination, token, updateDriverMarker]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || destinationLongitude === null || destinationLatitude === null) return;
    destinationMarkerRef.current?.setLngLat([destinationLongitude, destinationLatitude]);
  }, [destinationLatitude, destinationLongitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || destinationLongitude === null || destinationLatitude === null) return;
    const currentDestination: Coordinate = [destinationLongitude, destinationLatitude];
    const currentPickup: Coordinate | null = pickupLongitude !== null && pickupLatitude !== null ? [pickupLongitude, pickupLatitude] : null;
    const sourceId = 'delivery-route';
    const data = route?.coordinates?.length
      ? { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: route.coordinates } }
      : null;
    const update = () => {
      if (map.getSource(sourceId)) {
        (map.getSource(sourceId) as mapboxgl.GeoJSONSource).setData(data || { type: 'FeatureCollection', features: [] });
      } else if (data) {
        map.addSource(sourceId, { type: 'geojson', data });
        map.addLayer({ id: sourceId, type: 'line', source: sourceId, paint: { 'line-color': '#d65a3a', 'line-width': 5, 'line-opacity': 0.9 } });
      }
      if (initialFitDoneRef.current) return;
      const points = [currentDestination, currentPickup].filter(Boolean) as Coordinate[];
      if (route?.coordinates?.length) points.push(...route.coordinates);
      if (points.length > 1) {
        const bounds = points.reduce((result, point) => result.extend(point as mapboxgl.LngLatLike), new mapboxgl.LngLatBounds(points[0], points[0]));
        map.fitBounds(bounds, { padding: 50, maxZoom: 15, duration: 500 });
        initialFitDoneRef.current = true;
      }
    };
    if (map.isStyleLoaded()) update(); else map.once('load', update);
  }, [destinationLatitude, destinationLongitude, pickupLatitude, pickupLongitude, route]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !trackingActive || driverLongitude === null || driverLatitude === null) {
      if (!trackingActive) {
        driverMarkerRef.current?.remove();
        driverMarkerRef.current = null;
        previousDriverRef.current = null;
      }
      return;
    }
    const currentDriver: Coordinate = [driverLongitude, driverLatitude];
    latestDriverRef.current = currentDriver;
    if (!map.loaded()) return;
    updateDriverMarker(map, currentDriver, driverLabel);
  }, [driverLabel, driverLatitude, driverLongitude, trackingActive, updateDriverMarker]);

  if (configLoading) return <div className="delivery-map-unavailable">Loading delivery map…</div>;
  if (!token) return <div className="delivery-map-unavailable">Mapbox is not configured. Location updates remain available, but the map is unavailable.</div>;
  if (!hasValidDestination) return <div className="delivery-map-unavailable">Delivery destination coordinates are missing, so the map cannot be shown yet.</div>;
  return (
    <div className="delivery-map-shell">
      <div ref={containerRef} className="delivery-map" aria-label="Live delivery map" />
      {mapError && <div className="delivery-map-overlay">{mapError}</div>}
      {trackingActive && !hasValidDriver && (
        <div className="delivery-map-overlay">Waiting for the driver's first GPS coordinate.</div>
      )}
    </div>
  );
}

function isValidLngLat(value?: Coordinate | null): value is Coordinate {
  if (!value) return false;
  const [longitude, latitude] = value;
  return (
    Number.isFinite(longitude)
    && Number.isFinite(latitude)
    && longitude >= -180
    && longitude <= 180
    && latitude >= -90
    && latitude <= 90
  );
}
