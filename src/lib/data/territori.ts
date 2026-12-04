import { getManifest, leggiJsonDati } from './manifest';
import type { Indicatori } from './indicatori';

export const CLASSI_CCS = [
  { id: '1', nome: 'Superfici artificiali', colore: '#c85d4b' },
  { id: '2', nome: 'Superfici agricole', colore: '#c9b27a' },
  { id: '3', nome: 'Boschi e ambienti seminaturali', colore: '#5f8a62' },
  { id: '4', nome: 'Zone umide', colore: '#7fb3ad' },
  { id: '5', nome: 'Corpi idrici', colore: '#2f6177' },
];

export const NOTE_CCS: Record<string, string> = {
  '2007': 'edizione con metodo e legenda diversi dalle successive',
  '2021': 'dal 2021 nuova struttura della legenda Corine a 5 livelli',
};

export async function getIndicatori(): Promise<Indicatori | null> {
  const m = await getManifest();
  if (!m?.indicatori) return null;
  return leggiJsonDati<Indicatori>(m.indicatori);
}
