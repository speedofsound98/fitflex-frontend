// src/components/running/MapLayerToggle.jsx — Map / Satellite switch over a map (bottom-left; Leaflet's
// zoom is top-left and the attribution bottom-right). Hidden when satellite isn't configured.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { SATELLITE_LAYER } from '../../utils/mapTiles';

export default function MapLayerToggle({ layer, onChange }) {
  const { t } = useTranslation();
  if (!SATELLITE_LAYER) return null;
  return (
    <div role="radiogroup" aria-label={t('running.map.layer')}
      className="absolute bottom-3 start-3 z-[1000] inline-flex rounded-full bg-surface/95 p-1 text-xs font-semibold shadow">
      {['map', 'satellite'].map(id => (
        <button key={id} type="button" role="radio" aria-checked={layer.id === id} onClick={() => onChange(id)}
          className={`rounded-full px-3 py-1.5 ${layer.id === id ? 'bg-ink-900 text-surface' : 'text-ink-600 hover:text-ink-900'}`}>
          {t(`running.map.${id}`)}
        </button>
      ))}
    </div>
  );
}
