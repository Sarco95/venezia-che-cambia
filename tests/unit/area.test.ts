import { describe, expect, it } from 'vitest';
import {
  areaPoligono,
  misura,
  mollweide,
  mollweideInversa,
  type Griglia,
} from '../../src/features/area/misura';

// punti di controllo calcolati con pyproj (EPSG:4326 → ESRI:54009) dalla pipeline
const CONTROLLO: [number, number, number, number][] = [
  [12.1, 45.2, 975171.719, 5361928.12],
  [12.34, 45.44, 991870.56, 5387910.583],
  [12.6, 45.62, 1010734.141, 5407370.513],
];

describe('misura di un’area', () => {
  it('la proiezione coincide con PROJ entro un metro', () => {
    for (const [lng, lat, x, y] of CONTROLLO) {
      const [px, py] = mollweide(lng, lat);
      expect(Math.hypot(px - x, py - y)).toBeLessThan(1);
    }
  });

  it('conta le celle per centro e separa quelle senza dato', () => {
    const g: Griglia = {
      crs: 'ESRI:54009',
      x0: 990_000,
      y0: 5_390_000,
      cella_m: 100,
      larghezza: 10,
      altezza: 10,
      epoche: [1975, 2000],
      natura: { '1975': 'osservazione', '2000': 'osservazione' },
      nessun_dato: 65535,
      file: '',
      metodo: 'centro della cella',
      fonte: '',
      controllo: [],
    };
    const n = 100;
    const dati = new Uint16Array(2 * n);
    for (let k = 0; k < n; k++) {
      dati[k] = 1000;
      dati[n + k] = 2500;
    }
    dati[0] = 65535; // cella in alto a sinistra fuori dal Comune
    dati[n] = 65535;
    // quadrato di 300 × 300 m allineato alle celle (0..2, 0..2): 9 centri, uno senza dato
    const q: [number, number][] = [
      [990_000 + 10, 5_390_000 - 10],
      [990_000 + 290, 5_390_000 - 10],
      [990_000 + 290, 5_390_000 - 290],
      [990_000 + 10, 5_390_000 - 290],
    ];
    const m = misura(
      g,
      dati,
      q.map(([x, y]) => mollweideInversa(x, y)),
    );
    expect(m.fuori).toBe(1);
    expect(m.celle).toBe(8);
    expect(m.epoche.map((e) => e.edificatoM2)).toEqual([8000, 20000]);
    expect(m.areaM2).toBeCloseTo(280 * 280, -1);
  });

  it('calcola l’area di un poligono proiettato', () => {
    expect(
      areaPoligono([
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ]),
    ).toBe(10_000);
  });
});
