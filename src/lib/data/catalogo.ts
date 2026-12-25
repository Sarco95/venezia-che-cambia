/**
 * Catalogo fotografico dei luoghi (public/images/catalogo/indice.json), generato da
 * scripts/etl/foto.py sui runner: solo fotografie di Wikimedia Commons con licenza libera letta
 * dalla API. Le didascalie dei confronti sono scritte a mano in src/content/confronti.ts dopo aver
 * guardato le due immagini; nessun confronto è generato automaticamente con un testo.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface Foto {
  id: string;
  luogo: string;
  titolo: string;
  pagina: string;
  url: string;
  autore: string;
  licenza: string;
  url_licenza?: string | null;
  data_originale?: string | null;
  descrizione?: string | null;
  anno: number | null;
  datazione: string;
  categoria: string;
  lat: number | null;
  lng: number | null;
  file: string;
  file_piccolo: string;
  w: number;
  h: number;
  wp: number;
  hp: number;
}

export interface Luogo {
  id: string;
  nome: string;
  municipalita: string;
  tema: string;
  lat: number;
  lng: number;
  coordinate_da: string;
  wikidata?: string | null;
  descrizione_wikidata?: string | null;
  categorie: string[];
  foto: string[];
  anni: number[];
}

export interface Catalogo {
  luoghi: Luogo[];
  foto: Record<string, Foto>;
}

let cache: Promise<Catalogo | null> | null = null;

export function getCatalogo(): Promise<Catalogo | null> {
  cache ??= readFile(join(process.cwd(), 'public', 'images', 'catalogo', 'indice.json'), 'utf8')
    .then((t) => JSON.parse(t) as Catalogo)
    .catch(() => null);
  return cache;
}

export const MUNICIPALITA: Record<string, string> = {
  m1: 'Venezia, Murano, Burano',
  m2: 'Lido e Pellestrina',
  m3: 'Favaro Veneto',
  m4: 'Mestre e Carpenedo',
  m5: 'Chirignago e Zelarino',
  m6: 'Marghera',
  laguna: 'Laguna',
};

/** Anno leggibile con la sua affidabilità: «1955», «circa 1955», «data sconosciuta». */
export function annoFoto(f: Foto): string {
  if (f.anno == null) return 'data sconosciuta';
  return f.datazione.startsWith('data di scatto') ? String(f.anno) : `circa ${f.anno}`;
}

/** Testo alternativo: descrizione Commons quando c'è, altrimenti luogo e anno. */
export function altFoto(f: Foto, luogo?: Luogo): string {
  const base = luogo ? luogo.nome : 'Fotografia';
  const d = f.descrizione && f.descrizione.length < 160 ? `: ${f.descrizione}` : '';
  return `${base}, ${annoFoto(f)}${d}`;
}

export function fotoDi(c: Catalogo, l: Luogo): Foto[] {
  return l.foto.map((id) => c.foto[id]).filter((f): f is Foto => !!f);
}
