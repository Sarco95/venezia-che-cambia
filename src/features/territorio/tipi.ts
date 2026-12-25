/** Tipi della macchina del tempo territoriale (pagina /territorio/). */

export type Riquadro = [number, number, number, number];

/** Un'immagine del territorio a una data: satellite o carta storica georeferenziata. */
export interface Epoca {
  id: string;
  anno: number;
  /** etichetta breve sulla linea del tempo («1941», «2026») */
  etichetta: string;
  tipo: 'satellite' | 'carta';
  /** URL assoluto o relativo a /data/ dell'archivio PMTiles raster */
  sorgente: string;
  /** riga del cartiglio: sensore o carta, data, risoluzione */
  descrizione: string;
  risoluzione_m: number;
  minzoom: number;
  maxzoom: number;
  bounds: Riquadro;
  attribuzione: string;
  /** solo carte: errore di posizione stimato, in metri */
  errore_m?: number;
}

export interface VoceLegenda {
  colore: string;
  etichetta: string;
  /** valore della proprietà (solo livelli vettoriali) */
  valore?: string;
}

/** Ciò che è cambiato tra due date, disegnato sopra l'immagine più recente. */
export interface Sovrapposizione {
  id: string;
  titolo: string;
  /** indicatore misurato: non vanno confusi tra loro */
  indicatore: 'superficie edificata' | 'acqua e terra' | 'copertura del suolo';
  da: number;
  a: number;
  tipo: 'raster' | 'vettoriale';
  sorgente: string;
  /** vettoriale: «source-layer:proprietà» */
  codifica?: string;
  risoluzione: string;
  legenda: VoceLegenda[];
  nota: string;
  fonte: string;
  maxzoom: number;
}

/** Una tappa di un percorso guidato. */
export interface Tappa {
  id: string;
  titolo: string;
  /** municipalità o zona, per orientarsi */
  zona: string;
  riquadro: Riquadro;
  prima: string;
  dopo: string;
  sovrapposizione?: string;
  testo: string;
  /** fonti del testo, brevi */
  fonti: string[];
}
