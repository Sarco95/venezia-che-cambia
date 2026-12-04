import { describe, expect, it } from 'vitest';
import {
  etichetteVisibili,
  posizione,
  precedente,
  successivo,
  tempiDiPermanenza,
} from '../../src/features/timeline/logic';

const anni = [1975, 1990, 2000, 2020, 2030];

describe('righello del tempo', () => {
  it('posiziona gli anni in proporzione al tempo reale', () => {
    expect(posizione(1975, anni)).toBe(0);
    expect(posizione(2030, anni)).toBe(1);
    expect(posizione(2000, anni)).toBeCloseTo(25 / 55);
  });
  it('gestisce serie con un solo anno', () => {
    expect(posizione(2000, [2000])).toBe(0);
  });
  it('avanza solo tra anni documentati e rispetta il loop', () => {
    expect(successivo(1990, anni, false)).toBe(2000);
    expect(successivo(2030, anni, false)).toBeNull();
    expect(successivo(2030, anni, true)).toBe(1975);
    expect(successivo(1991, anni, false)).toBe(1975);
    expect(precedente(1975, anni)).toBeNull();
    expect(precedente(2000, anni)).toBe(1990);
  });
  it('distribuisce la durata totale in proporzione agli intervalli', () => {
    for (const durata of [20, 60]) {
      const t = tempiDiPermanenza(anni, durata, 1, 0);
      const totale = t.reduce((s, x) => s + x, 0);
      expect(totale).toBeCloseTo(durata * 1000, -1);
      // il salto 2000→2020 (20 anni) dura più del salto 1990→2000 (10 anni)
      expect(t[2]).toBeGreaterThan(t[1] ?? 0);
    }
  });
  it('raddoppiare la velocità dimezza la durata', () => {
    const a = tempiDiPermanenza(anni, 20, 1, 0).reduce((s, x) => s + x, 0);
    const b = tempiDiPermanenza(anni, 20, 2, 0).reduce((s, x) => s + x, 0);
    expect(b).toBeCloseTo(a / 2, -1);
  });
});

describe('etichette del righello', () => {
  const satellite = [1990, 1995, 2000, 2015, 2020, 2025, 2026];
  it('non sovrappone anni vicini e mostra sempre l’anno attivo', () => {
    const v = etichetteVisibili(satellite, 2026);
    expect(v.has(2026)).toBe(true);
    expect(v.has(2025)).toBe(false);
    expect(v.has(1990)).toBe(true);
    const w = etichetteVisibili(satellite, 2025);
    expect(w.has(2025)).toBe(true);
    expect(w.has(2026)).toBe(false);
  });
});
