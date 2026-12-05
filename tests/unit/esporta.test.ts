import { describe, expect, it } from 'vitest';
import { momento, sceltaMime, zoomEsportazione } from '../../src/features/export/esporta';

describe('esportazione', () => {
  it('preferisce MP4 e ripiega su WebM', () => {
    expect(sceltaMime(() => true)).toMatch(/^video\/mp4/);
    expect(sceltaMime((m) => m.startsWith('video/webm'))).toMatch(/^video\/webm/);
    expect(sceltaMime(() => false)).toBeNull();
  });

  it('mantiene l’estensione del lato corto', () => {
    expect(zoomEsportazione(12, 1080, 540)).toBeCloseTo(13);
    expect(zoomEsportazione(16.8, 4000, 500)).toBe(17);
    expect(zoomEsportazione(8.2, 100, 1000)).toBe(8);
  });

  it('passa da un anno all’altro attraverso il nero, senza sovrapporre due anni', () => {
    const d = 20;
    const n = 4; // 5 s per anno
    expect(momento(0, n, d)).toEqual({ i: 0, nero: 1 });
    expect(momento(2.5, n, d)).toEqual({ i: 0, nero: 0 });
    expect(momento(4.99, n, d).nero).toBeGreaterThan(0.9);
    expect(momento(5.01, n, d).i).toBe(1);
    // l'ultimo anno resta fermo fino alla fine
    expect(momento(19.99, n, d)).toEqual({ i: 3, nero: 0 });
    expect(momento(25, n, d).i).toBe(3);
  });
});
