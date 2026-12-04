import { describe, expect, it } from 'vitest';
import {
  formatEttari,
  formatIntero,
  formatPercentuale,
  formatPuntiPercentuali,
  formatVariazione,
  variazionePercentuale,
} from '../../src/lib/format/numeri';

describe('formattazione numerica italiana', () => {
  it('usa il punto per le migliaia e la virgola per i decimali', () => {
    expect(formatIntero(261321)).toBe('261.321');
    expect(formatPercentuale(12.345)).toBe('12,3%');
  });
  it('dichiara i valori mancanti invece di mostrare zero', () => {
    expect(formatIntero(null)).toBe('n.d.');
    expect(formatIntero(Number.NaN)).toBe('n.d.');
  });
  it('distingue percentuali e punti percentuali, con segno tipografico', () => {
    expect(formatPuntiPercentuali(-2.5)).toBe('−2,5 p.p.');
    expect(formatVariazione(1200)).toBe('+1.200');
  });
  it('converte metri quadrati in ettari', () => {
    expect(formatEttari(10_000)).toBe('1,0 ha');
    expect(formatEttari(5_000_000)).toBe('500 ha');
  });
  it('non divide per zero', () => {
    expect(variazionePercentuale(0, 10)).toBeNull();
    expect(variazionePercentuale(100, 150)).toBe(50);
  });
});
