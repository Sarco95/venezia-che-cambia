/**
 * Contratto tra la pipeline dati (scripts/etl) e il frontend.
 * La pipeline scrive public/data/manifest.json; il frontend lo valida con questo schema
 * e rifiuta la build se non è conforme. Ogni layer e ogni indicatore rimanda alle sue fonti.
 */
import { z } from 'zod';

export const Natura = z.enum([
  'osservazione',
  'stima',
  'interpolazione',
  'proiezione',
  'documento',
]);
export type Natura = z.infer<typeof Natura>;

export const StatoFonte = z.enum([
  'acquisita e validata',
  'acquisita con limitazioni',
  'disponibile ma non ancora acquisita',
  'consultabile ma non redistribuibile',
  'non raggiungibile',
  'licenza non verificata',
  'non utilizzabile',
]);

const url = z.url();
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}/);

export const Fonte = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nome: z.string().min(1),
  ente: z.string().min(1),
  url_pagina: url,
  url_download: url.optional(),
  licenza: z.string().min(1),
  url_licenza: url.optional(),
  attribuzione: z.string().min(1),
  acquisito_il: dataIso,
  versione: z.string().optional(),
  periodo: z.string().optional(),
  stato: StatoFonte,
  redistribuibile: z.boolean(),
  note: z.string().optional(),
});
export type Fonte = z.infer<typeof Fonte>;

export const Classe = z.object({
  valore: z.union([z.number(), z.string()]),
  etichetta: z.string(),
  colore: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export const Legenda = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('classi'), titolo: z.string(), classi: z.array(Classe).min(1) }),
  z.object({
    tipo: z.literal('continua'),
    titolo: z.string(),
    unita: z.string(),
    min: z.number(),
    max: z.number(),
    stops: z.array(z.tuple([z.number(), z.string()])).min(2),
  }),
  z.object({ tipo: z.literal('immagine'), titolo: z.string() }),
]);
export type Legenda = z.infer<typeof Legenda>;

export const Istante = z.object({
  anno: z.number().int().min(1800).max(2100),
  /** etichetta se l'istante non è un anno solare (es. "1954–1955") */
  etichetta: z.string().optional(),
  natura: Natura,
  /** percorso relativo a /data/ dell'archivio PMTiles, oppure URL tile {z}/{x}/{y} */
  sorgente: z.string().min(1),
  /** dimensione della cella per i raster; assente per i dati vettoriali */
  risoluzione_m: z.number().positive().optional(),
  note: z.string().optional(),
  /** immagini satellitari: sensore, data e ora reali dello scatto */
  sensore: z.string().optional(),
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  ora_utc: z.string().optional(),
  scena: z.string().optional(),
  nuvolosita_pct: z.number().optional(),
});
export type Istante = z.infer<typeof Istante>;

export const Layer = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  titolo: z.string(),
  descrizione: z.string(),
  gruppo: z.enum(['immagini', 'costruito', 'suolo', 'popolazione', 'laguna', 'riferimento']),
  tipo: z.enum(['raster', 'raster-dati', 'vettoriale']),
  /** per raster-dati: banda/valore codificato nei pixel (vedi METHODOLOGY.md) */
  codifica: z.string().optional(),
  fonti: z.array(z.string()).min(1),
  istanti: z.array(Istante).min(1),
  legenda: Legenda,
  /** consentire il confronto pixel per pixel nella modalità prima/dopo */
  confronto_pixel: z.boolean(),
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  minzoom: z.number().min(0).max(22),
  maxzoom: z.number().min(0).max(22),
  attribuzione: z.string(),
});
export type Layer = z.infer<typeof Layer>;

export const Manifest = z.object({
  schema: z.literal(1),
  generato_il: z.string(),
  build_id: z.string(),
  fonti: z.array(Fonte),
  layers: z.array(Layer),
  /** file JSON con gli indicatori per territorio (relativo a /data/) */
  indicatori: z.string().optional(),
  /** GeoJSON dei territori (comune, municipalità, quartieri) */
  territori: z.string().optional(),
  /** indice dei prodotti di variazione tra due date (modalità «Che cosa è cambiato?») */
  cambiamenti: z.string().optional(),
  /** griglia GHSL per misurare aree disegnate (metodo del centro della cella) */
  griglia_ghsl: z.string().optional(),
  basemap: z
    .object({ sorgente: z.string(), attribuzione: z.string(), fonte: z.string() })
    .optional(),
});
export type Manifest = z.infer<typeof Manifest>;

/** Controlli semantici oltre allo schema: riferimenti alle fonti e ordine degli istanti. */
export function controllaCoerenza(m: Manifest): string[] {
  const errori: string[] = [];
  const idFonti = new Set(m.fonti.map((f) => f.id));
  const pubblicabili = new Set(m.fonti.filter((f) => f.redistribuibile).map((f) => f.id));
  const idLayer = new Set<string>();
  for (const l of m.layers) {
    if (idLayer.has(l.id)) errori.push(`layer duplicato: ${l.id}`);
    idLayer.add(l.id);
    for (const f of l.fonti) {
      if (!idFonti.has(f)) errori.push(`${l.id}: fonte sconosciuta ${f}`);
      else if (!pubblicabili.has(f)) errori.push(`${l.id}: la fonte ${f} non è redistribuibile`);
    }
    const anni = l.istanti.map((i) => i.anno);
    for (let i = 1; i < anni.length; i++) {
      const prec = anni[i - 1];
      const corr = anni[i];
      if (prec !== undefined && corr !== undefined && corr <= prec) {
        errori.push(`${l.id}: istanti non in ordine crescente (${prec}, ${corr})`);
      }
    }
    if (l.minzoom > l.maxzoom) errori.push(`${l.id}: minzoom > maxzoom`);
    const [w, s, e, n] = l.bounds;
    if (!(w < e && s < n)) errori.push(`${l.id}: bounds non validi`);
  }
  return errori;
}
