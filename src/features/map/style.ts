/**
 * Stile cartografico costruito sullo schema Protomaps (OpenStreetMap).
 * Base scura e silenziosa: deve lasciare protagonisti i dati e le immagini.
 */
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

export const COLORI_MAPPA = {
  acqua: '#071f24',
  terra: '#12313a',
  verde: '#153934',
  edifici: '#1b3d45',
  strade: '#2a4f58',
  stradePrincipali: '#477079',
  ferrovia: '#3a5c64',
  confine: '#9FD3CB',
  testo: '#d5e3df',
  testoAlone: '#0A2A30',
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
      {
        id: 'terra',
        type: 'fill',
        source: BASE,
        'source-layer': 'earth',
        paint: { 'fill-color': COLORI_MAPPA.terra },
      },
      {
        id: 'verde',
        type: 'fill',
        source: BASE,
        'source-layer': 'landuse',
        filter: [
          'in',
          ['get', 'kind'],
          [
            'literal',
            ['park', 'wood', 'forest', 'grass', 'meadow', 'nature_reserve', 'wetland', 'farmland'],
          ],
        ],
        paint: { 'fill-color': COLORI_MAPPA.verde },
      },
      {
        id: 'acqua',
        type: 'fill',
        source: BASE,
        'source-layer': 'water',
        paint: { 'fill-color': COLORI_MAPPA.acqua },
      },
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
          'line-color': [
            'match',
            ['get', 'kind'],
            'minor_road',
            COLORI_MAPPA.strade,
            COLORI_MAPPA.stradePrincipali,
          ],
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
export function layerConfini(
  territoriUrl: string | null,
): { sorgente: string; layers: LayerSpecification[] } | null {
  if (!territoriUrl) return null;
  return {
    sorgente: territoriUrl,
    layers: [
      {
        id: 'confini-municipalita',
        type: 'line',
        source: 'territori',
        filter: ['==', ['get', 'tipo'], 'municipalita'],
        paint: {
          'line-color': COLORI_MAPPA.confine,
          'line-opacity': 0.55,
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.6, 14, 1.4],
          'line-dasharray': [4, 2],
        },
      },
      {
        id: 'confine-comune',
        type: 'line',
        source: 'territori',
        filter: ['==', ['get', 'tipo'], 'comune'],
        paint: {
          'line-color': COLORI_MAPPA.confine,
          'line-opacity': 0.9,
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 2.2],
        },
      },
    ],
  };
}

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
      paint: {
        'text-color': COLORI_MAPPA.testo,
        'text-halo-color': COLORI_MAPPA.testoAlone,
        'text-halo-width': 1.4,
      },
    },
  ];
}

export const PRIMO_SUPERIORE = 'toponimi';
