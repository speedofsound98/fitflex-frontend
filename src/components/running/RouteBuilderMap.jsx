// src/components/running/RouteBuilderMap.jsx — the route builder's map: click to add a waypoint,
// drag one to move it, click one to remove it. All state lives in the page (RouteBuilder.jsx).
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Polygon, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useMapLayer } from '../../utils/mapTiles';
import MapLayerToggle from './MapLayerToggle';
import { DEFAULT_CENTER } from '../../utils/routeModel';

const BRAND = '#e8702a';

const dot = (color) => L.divIcon({
  className: '',
  html: `<span style="display:block;width:14px;height:14px;border-radius:9999px;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4);background:${color}"></span>`,
  iconSize: [14, 14], iconAnchor: [7, 7],
});
const ICONS = { start: dot('#16a34a'), end: dot('#111827'), mid: dot(BRAND) };
const PIN = L.divIcon({
  className: '',
  html: '<span style="display:block;width:20px;height:20px;border-radius:9999px;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45);background:#16a34a"></span>',
  iconSize: [20, 20], iconAnchor: [10, 10],
});

function ClickToAdd({ onAdd }) {
  useMapEvents({ click: (e) => onAdd([e.latlng.lat, e.latlng.lng]) });
  return null;
}
function Recenter({ center, fit }) {
  const map = useMap();
  useEffect(() => { if (fit?.length >= 2) map.fitBounds(fit, { padding: [40, 40] }); }, [map, fit]);
  useEffect(() => { if (center) map.setView(center, Math.max(map.getZoom(), 15)); }, [map, center]);
  return null;
}

// previews: suggested routes (grey; the active one in brand colour, clickable); startPin: the suggestion start.
export default function RouteBuilderMap({ center, fit, geometry, waypoints, onAdd, onMove, onRemove, waypointTitle, previews = [], activePreview = null, onPreviewClick, startPin = null, closedAreas = [] }) {
  const [layer, setLayer] = useMapLayer();
  return (
    <>
    <MapContainer center={center || DEFAULT_CENTER} zoom={14} className="h-full w-full" doubleClickZoom={false}>
      <TileLayer key={layer.id} url={layer.url} attribution={layer.attribution} maxZoom={layer.maxZoom} />
      <Recenter center={center} fit={fit} />
      <ClickToAdd onAdd={onAdd} />
      {geometry.length >= 2 && (
        <>
          <Polyline positions={geometry} pathOptions={{ color: '#ffffff', weight: 7, opacity: 0.9 }} />
          <Polyline positions={geometry} pathOptions={{ color: BRAND, weight: 4 }} />
        </>
      )}
      {closedAreas.map((a, i) => (
        <Polygon key={`ca${i}`} positions={a.ring} interactive={false}
          pathOptions={a.kind === 'spot'
            ? { color: '#dc2626', weight: 2, fillColor: '#dc2626', fillOpacity: 0.35 }
            : { color: '#dc2626', weight: 1.5, dashArray: '4 4', fillColor: '#dc2626', fillOpacity: 0.14 }} />
      ))}
      {previews.map((g, i) => (i === activePreview ? null : (
        <Polyline key={`pv${i}`} positions={g} eventHandlers={{ click: () => onPreviewClick?.(i) }}
          pathOptions={{ color: '#64748b', weight: 4, opacity: 0.55, bubblingMouseEvents: false }} />
      )))}
      {activePreview != null && previews[activePreview] && (
        <>
          <Polyline positions={previews[activePreview]} pathOptions={{ color: '#ffffff', weight: 8, opacity: 0.9, bubblingMouseEvents: false }} />
          <Polyline positions={previews[activePreview]} pathOptions={{ color: BRAND, weight: 5, bubblingMouseEvents: false }} />
        </>
      )}
      {startPin && <Marker position={startPin} icon={PIN} interactive={false} />}
      {waypoints.map((p, i) => (
        <Marker key={`${i}-${p[0]}-${p[1]}`} position={p} draggable title={waypointTitle}
          icon={i === 0 ? ICONS.start : i === waypoints.length - 1 ? ICONS.end : ICONS.mid}
          eventHandlers={{
            dragend: (e) => { const ll = e.target.getLatLng(); onMove(i, [ll.lat, ll.lng]); },
            click: () => onRemove(i),
          }} />
      ))}
    </MapContainer>
    <MapLayerToggle layer={layer} onChange={setLayer} />
    </>
  );
}
