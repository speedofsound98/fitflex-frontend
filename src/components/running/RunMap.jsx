// src/components/running/RunMap.jsx — Leaflet map of a run (or route): the track, start/finish
// dots, and an optional highlighted point (the chart hover position). Shared with the route builder.
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const BRAND = '#e8702a';

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points?.length >= 2) map.fitBounds(points, { padding: [24, 24] });
  }, [map, points]);
  return null;
}

export default function RunMap({ points, highlight, className = 'h-80', label }) {
  if (!points || points.length < 2) return null;
  const start = points[0], end = points[points.length - 1];
  return (
    <div className={`relative z-0 overflow-hidden rounded-2xl ${className}`} role="img" aria-label={label}>
      <MapContainer bounds={points} scrollWheelZoom={false} className="h-full w-full" attributionControl>
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxZoom={19} />
        <FitBounds points={points} />
        {/* white casing under the line keeps it readable on any tile */}
        <Polyline positions={points} pathOptions={{ color: '#ffffff', weight: 7, opacity: 0.9 }} />
        <Polyline positions={points} pathOptions={{ color: BRAND, weight: 4 }} />
        <CircleMarker center={start} radius={7} pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#16a34a', fillOpacity: 1 }} />
        <CircleMarker center={end} radius={7} pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#111827', fillOpacity: 1 }} />
        {highlight && (
          <CircleMarker center={highlight} radius={8} pathOptions={{ color: '#ffffff', weight: 3, fillColor: BRAND, fillOpacity: 1 }} />
        )}
      </MapContainer>
    </div>
  );
}
