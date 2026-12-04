/** Struttura di public/data/indicatori.json (prodotto da scripts/etl/process.py → territori). */
import type { Natura } from '../validation/manifest';

export interface PuntoGhsl {
  anno: number;
  natura: Natura;
  edificato_m2: number;
  popolazione_stimata: number;
}

export interface Ispra {
  stock_ettari: Record<string, number>;
  stock_percentuale: Record<string, number>;
  flussi: { voce: string; da: number; a: number; ettari: number }[];
}

export interface Territorio {
  nome: string;
  tipo: 'comune' | 'municipalita';
  area_km2: number;
  censimento_2021?: { POP21: number; FAM21: number; ABI21: number; EDI21: number };
  ghsl?: PuntoGhsl[];
  /** anno → classe di 1° livello → ettari */
  ccs?: Record<string, Record<string, number>>;
  ispra?: Ispra;
}

export type Indicatori = Record<string, Territorio>;
