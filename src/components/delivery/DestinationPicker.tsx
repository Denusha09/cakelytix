import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { api } from '../../lib/api';

type Props = { value: { latitude: number; longitude: number } | null; onChange: (value: { latitude: number; longitude: number }) => void };
export default function DestinationPicker({ value, onChange }: Props) {
  const [token, setToken] = useState<string | null>(import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN || null);
  const [configLoading, setConfigLoading] = useState(!token);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  useEffect(() => {
    if (token) return;
    api<{ mapboxPublicToken: string | null }>('/public-config')
      .then((config) => setToken(config.mapboxPublicToken || null))
      .catch(() => setToken(null))
      .finally(() => setConfigLoading(false));
  }, [token]);
  useEffect(() => {
    if (!containerRef.current || !token) return undefined;
    mapboxgl.accessToken = token;
    const initial: [number, number] = value ? [value.longitude, value.latitude] : [81.2152, 8.5874];
    const map = new mapboxgl.Map({ container: containerRef.current, style: 'mapbox://styles/mapbox/streets-v12', center: initial, zoom: value ? 14 : 11 });
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    markerRef.current = new mapboxgl.Marker({ color: '#15803d', draggable: true }).setLngLat(initial).addTo(map);
    const emit = () => { const point = markerRef.current?.getLngLat(); if (point) onChange({ latitude: point.lat, longitude: point.lng }); };
    map.on('click', (event) => { markerRef.current?.setLngLat(event.lngLat); emit(); });
    markerRef.current.on('dragend', emit);
    mapRef.current = map;
    return () => { markerRef.current?.remove(); map.remove(); mapRef.current = null; };
  }, [token]);
  if (configLoading) return <p className="system-help">Loading destination map…</p>;
  if (!token) return <p className="system-help">Mapbox destination selection is unavailable because no public Mapbox token is configured.</p>;
  return <div ref={containerRef} className="destination-picker" aria-label="Choose delivery destination" />;
}
