// src/utils/mapTiles.js — the map's base layers. Street map (OpenStreetMap) always; satellite with
// street names on top ("hybrid", MapTiler) when VITE_MAPTILER_KEY is set. The key is public by design
// (it's in every tile URL): lock it to the site's addresses in the MapTiler dashboard.
// The choice is remembered and shared by every map on the page.
import { useCallback, useEffect, useState } from 'react';

// Trimmed: a key pasted into Vercel easily picks up a stray line break or space.
const KEY = typeof import.meta.env.VITE_MAPTILER_KEY === 'string' ? import.meta.env.VITE_MAPTILER_KEY.trim() : undefined;
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

export const STREET_LAYER = { id: 'map', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: OSM_ATTR, maxZoom: 19 };
export const SATELLITE_LAYER = typeof KEY === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(KEY)
  ? {
    id: 'satellite',
    url: `https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}.jpg?key=${KEY}`,
    attribution: `<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">&copy; MapTiler</a> ${OSM_ATTR}`,
    maxZoom: 20,
  }
  : null;

export const layerFor = (id) => (id === 'satellite' && SATELLITE_LAYER ? SATELLITE_LAYER : STREET_LAYER);

const STORE = 'fitflex.mapLayer';
const EVENT = 'fitflex:maplayer';
const read = () => { try { return localStorage.getItem(STORE) === 'satellite' ? 'satellite' : 'map'; } catch { return 'map'; } };

export function useMapLayer() {
  const [id, setId] = useState(read);
  useEffect(() => {
    const sync = () => setId(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  const choose = useCallback((next) => {
    try { localStorage.setItem(STORE, next === 'satellite' ? 'satellite' : 'map'); } catch { /* private mode */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [layerFor(id), choose];
}
