// Fixture di test: struttura valida ma valori fittizi. Non viene mai pubblicata.
import type { Layer } from '../../src/lib/validation/manifest';

export const layerProva: Layer = {
  id: 'prova',
  titolo: 'Livello di prova',
  descrizione: 'solo per i test',
  gruppo: 'costruito',
  tipo: 'raster-dati',
  fonti: ['fonte-prova'],
  istanti: [1975, 1990, 2000, 2020, 2030].map((anno) => ({
    anno,
    natura: anno === 2030 ? 'proiezione' : anno === 2020 ? 'interpolazione' : 'osservazione',
    sorgente: `prova/${anno}.pmtiles`,
    risoluzione_m: 100,
  })),
  legenda: {
    tipo: 'classi',
    titolo: 'Classi',
    classi: [{ valore: 1, etichetta: 'uno', colore: '#000000' }],
  },
  confronto_pixel: true,
  bounds: [12.1, 45.1, 12.6, 45.6],
  minzoom: 8,
  maxzoom: 14,
  attribuzione: 'prova',
};
