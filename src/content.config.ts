/**
 * Collezione delle storie: un file Markdown per storia, con i passi del racconto nel frontmatter.
 * Lo schema impedisce passi senza testo, viste fuori dal Comune e fonti senza indirizzo.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const vista = z.object({
  lng: z.number().min(11.9).max(12.8),
  lat: z.number().min(45.1).max(45.7),
  zoom: z.number().min(8).max(17),
  bearing: z.number().default(0),
});

const passo = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** testo del passo in Markdown semplice (paragrafi, enfasi, collegamenti) */
  testo: z.string().min(20),
  vista,
  /** livello dell'atlante da mostrare (id del manifest) e anno documentato di quel livello */
  layer: z.string().optional(),
  anno: z.number().int().optional(),
  /** territorio da evidenziare (id di territori.geojson: comune, m1–m6, q1–q13) */
  evidenzia: z.string().optional(),
  /** grafico lato server da inserire sotto il testo */
  grafico: z.string().optional(),
  /** numeri delle fonti (elenco `fonti`) che sostengono il passo */
  fonti: z.array(z.number().int().min(1)).min(1),
});

const storie = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/storie' }),
  schema: z.object({
    titolo: z.string(),
    sottotitolo: z.string(),
    ordine: z.number().int(),
    sintesi: z.string().max(320),
    passi: z.array(passo).min(3),
    fonti: z
      .array(z.object({ titolo: z.string(), url: z.url(), note: z.string().optional() }))
      .min(2),
    /** dati in conflitto tra fonti o non verificati, dichiarati in fondo al racconto */
    avvertenze: z.array(z.string()).default([]),
  }),
});

export const collections = { storie };
