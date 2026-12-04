import { describe, expect, it } from 'vitest';
import { confrontoRighe } from '../../src/lib/data/confronto';
import type { Territorio } from '../../src/lib/data/indicatori';

// valori di prova, non dati reali
const a: Territorio = {
  nome: 'A',
  tipo: 'municipalita',
  area_km2: 10,
  censimento_2021: { POP21: 1000, FAM21: 1, ABI21: 1, EDI21: 1 },
  ghsl: [{ anno: 2000, natura: 'osservazione', edificato_m2: 1_000_000, popolazione_stimata: 0 }],
  ccs: { '2023': { '1': 50, '2': 50 } },
};
const b: Territorio = {
  nome: 'B',
  tipo: 'municipalita',
  area_km2: 20,
  ghsl: [{ anno: 2000, natura: 'osservazione', edificato_m2: 1_000_000, popolazione_stimata: 0 }],
  ccs: { '2023': { '1': 25, '2': 75 } },
};

describe('confronto tra territori', () => {
  it('distingue percentuali e punti percentuali', () => {
    const r = confrontoRighe(a, b, 2000);
    const art = r.find((x) => x.etichetta.startsWith('Superfici artificiali'));
    expect(art?.a).toBe('50,0%');
    expect(art?.diff).toBe('+25,0 p.p.');
  });
  it('non inventa la popolazione mancante', () => {
    const r = confrontoRighe(a, b, 2000);
    const pop = r.find((x) => x.etichetta.startsWith('Residenti,'));
    expect(pop?.b).toBe('n.d.');
    expect(pop?.diff).toBe('n.d.');
  });
  it('usa la superficie del territorio come denominatore', () => {
    const q = confrontoRighe(a, b, 2000).find((x) => x.etichetta.startsWith('Quota edificata'));
    expect(q?.a).toBe('10,0%');
    expect(q?.b).toBe('5,0%');
  });
});
