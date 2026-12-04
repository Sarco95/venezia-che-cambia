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

export interface PopolazioneAnagrafe {
  /** anno → residenti per grande zona (al 31 dicembre; 1871–1936 di fonte censuaria) */
  serie: Record<string, { centro_storico: number; estuario: number; terraferma: number; totale: number }>;
  note: string[];
  fonte: string;
  titolo: string;
}

export interface Territorio {
  nome: string;
  tipo: 'comune' | 'municipalita' | 'quartiere';
  area_km2: number;
  censimento_2021?: { POP21: number; FAM21: number; ABI21: number; EDI21: number };
  ghsl?: PuntoGhsl[];
  /** anno → classe di 1° livello → ettari */
  ccs?: Record<string, Record<string, number>>;
  ispra?: Ispra;
  popolazione_anagrafe?: PopolazioneAnagrafe;
  /** ripartizione della superficie amministrativa secondo la carta di copertura del suolo */
  /** quartieri (delimitazione 1997–2005): serie anagrafica e località Istat 2011 */
  popolazione_quartiere?: { nome_comunale: string; serie: Record<string, number | null>; note: string[]; fonte: string };
  localita?: { elenco: { codice: number; nome: string; serie: Record<string, number | null> }[]; note: string[] };
  /** id della municipalità di appartenenza (secondo la legenda comunale) */
  municipalita?: string | null;
  superfici?: { anno: number; fonte: string; terre_km2: number; zone_umide_km2: number; acque_km2: number };
}

export type Indicatori = Record<string, Territorio>;
