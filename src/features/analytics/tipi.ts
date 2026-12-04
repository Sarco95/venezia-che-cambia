/** Prodotti di variazione pubblicati dalla pipeline (public/data/cambiamenti/indice.json). */
export interface VoceLegenda {
  valore: string | number;
  etichetta: string;
  colore: string;
}

export interface ProdottoCambiamento {
  id: string;
  tema: 'edificato' | 'copertura';
  da: number;
  a: number;
  tipo: 'raster-dati' | 'vettoriale';
  codifica?: string;
  sorgente: string;
  fonti: string[];
  risoluzione_m?: number;
  legenda: VoceLegenda[];
  /** territorio → per l'edificato: aumenti_m2, diminuzioni_m2, saldo_m2; per la copertura: ettari per tipo di transizione */
  statistiche: Record<string, Record<string, number>>;
  matrice_comune_ha?: Record<string, number>;
  nota: string;
}

/** Variazione demografica per quartiere: calcolata nel browser dalle serie anagrafiche pubblicate. */
export interface SeriePopolazioneQuartiere {
  id: string;
  nome: string;
  serie: Record<string, number | null>;
}
