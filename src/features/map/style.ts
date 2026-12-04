/**
 * Stile cartografico «foglio di rilievo» costruito sullo schema Protomaps (OpenStreetMap).
 * Base scura e silenziosa: deve lasciare protagonisti i dati e le immagini.
 */
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

export const COLORI_MAPPA = {
  acqua: '#16262d',
  terra: '#1d2529',
  verde: '#1f2b27',
  edifici: '#262f33',
  strade: '#3a464b',
  stradePrincipali: '#55615f',
  ferrovia: '#4a5459',
  confine: '#9BC8C3',
  testo: '#d8d0c1',
  testoAlone: '#151C20',
};

const BASE = 'base';

export function stileBase(basemapUrl: string | null, glyphs: string): StyleSpecification {
  const layers: LayerSpecification[] = [
    { id: 'sfondo', type: 'background', paint: { 'background-color': COLORI_MAPPA.acqua } },
  ];
  const sources: StyleSpecification['sources'] = {};
  if (basemapUrl) {
    sources[BASE] = {
      type: 'vector',
      url: `pmtiles://${basemapUrl}`,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    };
    layers.push(
      { id: 'terra', type: 'fill', source: BASE, 'source-layer': 'earth', paint: { 'fill-color': COLORI_MAPPA.terra } },
      {
        id: 'verde',
        type: 'fill',
        source: BASE,
        'source-layer': 'landuse',
        filter: ['in', ['get', 'kind'], ['literal', ['park', 'wood', 'forest', 'grass', 'meadow', 'nature_reserve', 'wetland', 'farmland']]],
        paint: { 'fill-color': COLORI_MAPPA.verde },
      },
      { id: 'acqua', type: 'fill', source: BASE, 'source-layer': 'water', paint: { 'fill-color': COLORI_MAPPA.acqua } },
      {
        id: 'edifici',
        type: 'fill',
        source: BASE,
        'source-layer': 'buildings',
        minzoom: 13,
        paint: { 'fill-color': COLORI_MAPPA.edifici },
      },
      {
        id: 'strade',
        type: 'line',
        source: BASE,
        'source-layer': 'roads',
        filter: ['in', ['get', 'kind'], ['literal', ['minor_road', 'major_road', 'highway']]],
        paint: {
          'line-color': ['match', ['get', 'kind'], 'minor_road', COLORI_MAPPA.strade, COLORI_MAPPA.stradePrincipali],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.3, 14, 1, 17, 3],
        },
      },
      {
        id: 'ferrovia',
        type: 'line',
        source: BASE,
        'source-layer': 'roads',
        filter: ['==', ['get', 'kind'], 'rail'],
        paint: { 'line-color': COLORI_MAPPA.ferrovia, 'line-width': 0.8, 'line-dasharray': [3, 2] },
      },
    );
  }
  return { version: 8, glyphs, sources, layers };
}

/** Toponimi e confini vanno sempre sopra i dati: si aggiungono dopo i layer tematici. */
export function layerSuperiori(basemap: boolean): LayerSpecification[] {
  if (!basemap) return [];
  return [
    {
      id: 'toponimi',
      type: 'symbol',
      source: BASE,
      'source-layer': 'places',
      filter: ['in', ['get', 'kind'], ['literal', ['locality', 'neighbourhood', 'macrohood']]],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 10, 11, 15, 15],
        'text-letter-spacing': 0.02,
        'text-max-width': 8,
      },
      paint: { 'text-color': COLORI_MAPPA.testo, 'text-halo-color': COLORI_MAPPA.testoAlone, 'text-halo-width': 1.4 },
    },
  ];
}

export const PRIMO_SUPERIORE = 'toponimi';
