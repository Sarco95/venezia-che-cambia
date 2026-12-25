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
  /** immagine trovata per vicinanza geografica, non per categoria: raggio in metri */
  vicinanza_m?: number;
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

/**
 * Il catalogo come lo pubblica la pipeline, meno le immagini scartate dalla revisione visiva
 * (data/manifests/foto-escluse.json): fuori tema, doppioni, luoghi sbagliati.
 */
export function getCatalogo(): Promise<Catalogo | null> {
  cache ??= (async () => {
    try {
      const radice = process.cwd();
      const c = JSON.parse(
        await readFile(join(radice, 'public', 'images', 'catalogo', 'indice.json'), 'utf8'),
      ) as Catalogo;
      let escluse = new Set<string>();
      try {
        const e = JSON.parse(
          await readFile(join(radice, 'data', 'manifests', 'foto-escluse.json'), 'utf8'),
        ) as { escluse: Record<string, unknown> };
        escluse = new Set(Object.keys(e.escluse));
      } catch {
        /* nessuna esclusione registrata */
      }
      const foto = Object.fromEntries(
        Object.entries(c.foto).filter(([, f]) => !escluse.has(f.titolo)),
      );
      const luoghi = c.luoghi.map((l) => {
        const ids = l.foto.filter((id) => id in foto);
        const anni = [
          ...new Set(ids.map((id) => foto[id]?.anno).filter((a): a is number => a != null)),
        ].sort((a, b) => a - b);
        return { ...l, foto: ids, anni };
      });
      return { ...c, foto, luoghi };
    } catch {
      return null;
    }
  })();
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

/** Fotografia per titolo del file su Commons (identificativo stabile tra un'acquisizione e l'altra). */
export function fotoPerTitolo(c: Catalogo, titolo: string): Foto | undefined {
  const t = titolo.startsWith('File:') ? titolo : `File:${titolo}`;
  return Object.values(c.foto).find((f) => f.titolo === t);
}

/** Autore leggibile: toglie le ripetizioni dei metadati di Commons e traduce «Unknown author». */
export function autoreFoto(f: Foto, max = 70): string {
  let a = f.autore.replace(/\s+/g, ' ').trim();
  const meta = a.length / 2;
  if (a.length % 2 === 0 && a.slice(0, meta) === a.slice(meta)) a = a.slice(0, meta);
  if (/^(unknown|anonymous|unbekannt)( author| photographer)?$/i.test(a)) a = 'autore sconosciuto';
  return a.length > max ? `${a.slice(0, max - 1)}…` : a;
}
