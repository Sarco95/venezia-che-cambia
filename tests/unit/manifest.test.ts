import { describe, expect, it } from 'vitest';
import { controllaCoerenza, Manifest } from '../../src/lib/validation/manifest';
import { layerProva } from './fixture';

const fonte = {
  id: 'fonte-prova',
  nome: 'Fonte di prova',
  ente: 'Ente',
  url_pagina: 'https://example.org/',
  licenza: 'CC BY 4.0',
  attribuzione: 'Ente',
  acquisito_il: '2026-12-04',
  stato: 'acquisita e validata' as const,
  redistribuibile: true,
};
const base = {
  schema: 1 as const,
  generato_il: '2026-12-04T10:00:00Z',
  build_id: 'x',
  fonti: [fonte],
  layers: [layerProva],
};

describe('manifest dei dati', () => {
  it('accetta un manifest coerente', () => {
    expect(controllaCoerenza(Manifest.parse(base))).toEqual([]);
  });
  it('rifiuta layer con fonti non redistribuibili', () => {
    const m = Manifest.parse({ ...base, fonti: [{ ...fonte, redistribuibile: false }] });
    expect(controllaCoerenza(m).join()).toMatch(/non è redistribuibile/);
  });
  it('rifiuta fonti sconosciute e anni fuori ordine', () => {
    const l = { ...layerProva, fonti: ['ignota'], istanti: [...layerProva.istanti].reverse() };
    const errori = controllaCoerenza(Manifest.parse({ ...base, layers: [l] }));
    expect(errori.some((e) => e.includes('sconosciuta'))).toBe(true);
    expect(errori.some((e) => e.includes('ordine'))).toBe(true);
  });
  it('rifiuta anni non plausibili e natura sconosciuta', () => {
    const l = { ...layerProva, istanti: [{ ...layerProva.istanti[0], anno: 3000 }] };
    expect(() => Manifest.parse({ ...base, layers: [l] })).toThrow();
    const l2 = { ...layerProva, istanti: [{ ...layerProva.istanti[0], natura: 'inventato' }] };
    expect(() => Manifest.parse({ ...base, layers: [l2] })).toThrow();
  });
});
