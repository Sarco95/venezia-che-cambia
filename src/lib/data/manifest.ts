/**
 * Lettura del manifest dei dati al momento della build (lato server Astro).
 * Se il manifest non esiste ancora, il sito si costruisce comunque ma tutte le
 * funzioni che dipendono dai dati risultano disattivate e lo dichiarano.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Manifest, controllaCoerenza } from '../validation/manifest';

let cache: Promise<Manifest | null> | undefined;

async function carica(): Promise<Manifest | null> {
  const percorso = join(process.cwd(), 'public', 'data', 'manifest.json');
  let testo: string;
  try {
    testo = await readFile(percorso, 'utf8');
  } catch {
    return null;
  }
  const m = Manifest.parse(JSON.parse(testo));
  const errori = controllaCoerenza(m);
  if (errori.length) {
    throw new Error(`manifest.json non coerente:\n- ${errori.join('\n- ')}`);
  }
  return m;
}

export function getManifest(): Promise<Manifest | null> {
  cache ??= carica();
  return cache;
}

export async function getAggiornamento(): Promise<string | null> {
  const m = await getManifest();
  if (!m) return null;
  return new Date(m.generato_il).toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Rome',
  });
}

export async function leggiJsonDati<T>(relativo: string): Promise<T | null> {
  try {
    const t = await readFile(join(process.cwd(), 'public', 'data', relativo), 'utf8');
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
}
