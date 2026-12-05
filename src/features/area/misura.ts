/**
 * Misura della superficie edificata (GHSL) dentro un'area disegnata dall'utente.
 * Metodo del centro della cella: una cella da 100 m conta per intero se il suo centro cade
 * nell'area, altrimenti non conta. È lo stesso metodo dichiarato nel file della griglia e non
 * produce mai stime di popolazione.
 */
export interface Griglia {
  crs: string;
  x0: number;
  y0: number;
  cella_m: number;
  larghezza: number;
  altezza: number;
  epoche: number[];
  natura: Record<string, string>;
  nessun_dato: number;
  file: string;
  metodo: string;
  fonte: string;
  controllo: [number, number, number, number][];
}

export interface Misura {
  /** celle con centro nell'area e dato disponibile */
  celle: number;
  /** celle con centro nell'area ma fuori dal Comune (nessun dato) */
  fuori: number;
  areaM2: number;
  epoche: { anno: number; natura: string; edificatoM2: number }[];
}

/** Celle minime per mostrare un numero: sotto, la risoluzione a 100 m non basta. */
export const CELLE_MINIME = 20;

const R = 6378137; // ESRI:54009: Mollweide sul semiasse maggiore WGS84

/** Proiezione di Mollweide (sfera di raggio R), come ESRI:54009 in PROJ. */
export function mollweide(lng: number, lat: number): [number, number] {
  const phi = (lat * Math.PI) / 180;
  const lam = (lng * Math.PI) / 180;
  let t = phi;
  const k = Math.PI * Math.sin(phi);
  for (let i = 0; i < 50; i++) {
    const d = (2 * t + Math.sin(2 * t) - k) / (2 + 2 * Math.cos(2 * t));
    t -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return [((2 * Math.SQRT2) / Math.PI) * R * lam * Math.cos(t), Math.SQRT2 * R * Math.sin(t)];
}

export function mollweideInversa(x: number, y: number): [number, number] {
  const t = Math.asin(y / (Math.SQRT2 * R));
  const phi = Math.asin((2 * t + Math.sin(2 * t)) / Math.PI);
  const lam = (Math.PI * x) / (2 * Math.SQRT2 * R * Math.cos(t));
  return [(lam * 180) / Math.PI, (phi * 180) / Math.PI];
}

/** Errore massimo (m) della proiezione rispetto ai punti di controllo calcolati dalla pipeline. */
export function erroreControllo(g: Griglia): number {
  return Math.max(
    ...g.controllo.map(([lng, lat, x, y]) => {
      const [px, py] = mollweide(lng, lat);
      return Math.hypot(px - x, py - y);
    }),
  );
}

export function dentro(x: number, y: number, poli: [number, number][]): boolean {
  let d = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i] as [number, number];
    const [xj, yj] = poli[j] as [number, number];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

export function areaPoligono(poli: [number, number][]): number {
  let s = 0;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i] as [number, number];
    const [xj, yj] = poli[j] as [number, number];
    s += xj * yi - xi * yj;
  }
  return Math.abs(s) / 2;
}

export function misura(g: Griglia, dati: Uint16Array, lonlat: [number, number][]): Misura {
  const poli = lonlat.map(([lng, lat]) => mollweide(lng, lat));
  const xs = poli.map((p) => p[0]);
  const ys = poli.map((p) => p[1]);
  const c = g.cella_m;
  const cMin = Math.max(0, Math.floor((Math.min(...xs) - g.x0) / c));
  const cMax = Math.min(g.larghezza - 1, Math.floor((Math.max(...xs) - g.x0) / c));
  const rMin = Math.max(0, Math.floor((g.y0 - Math.max(...ys)) / c));
  const rMax = Math.min(g.altezza - 1, Math.floor((g.y0 - Math.min(...ys)) / c));
  const somme = g.epoche.map(() => 0);
  let celle = 0;
  let fuori = 0;
  const n = g.larghezza * g.altezza;
  for (let r = rMin; r <= rMax; r++) {
    const y = g.y0 - (r + 0.5) * c;
    for (let col = cMin; col <= cMax; col++) {
      const x = g.x0 + (col + 0.5) * c;
      if (!dentro(x, y, poli)) continue;
      const k = r * g.larghezza + col;
      if (dati[k] === g.nessun_dato) {
        fuori++;
        continue;
      }
      celle++;
      g.epoche.forEach((_, e) => (somme[e] = (somme[e] ?? 0) + (dati[e * n + k] ?? 0)));
    }
  }
  return {
    celle,
    fuori,
    areaM2: areaPoligono(poli),
    epoche: g.epoche.map((anno, e) => ({
      anno,
      natura: g.natura[String(anno)] ?? 'stima',
      edificatoM2: somme[e] ?? 0,
    })),
  };
}

/** Scarica e decomprime la griglia (gzip), anche se il server l'ha già decompressa. */
export async function caricaGriglia(
  urlJson: string,
): Promise<{ griglia: Griglia; dati: Uint16Array }> {
  const griglia = (await (await fetch(urlJson)).json()) as Griglia;
  const base = new URL(urlJson, window.location.href);
  const url = new URL(`/data/${griglia.file}`, base.origin);
  let buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    const flusso = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    buf = new Uint8Array(await new Response(flusso).arrayBuffer());
  }
  const attesi = griglia.larghezza * griglia.altezza * griglia.epoche.length;
  if (buf.byteLength !== attesi * 2) throw new Error('griglia GHSL incompleta');
  return { griglia, dati: new Uint16Array(buf.buffer, buf.byteOffset, attesi) };
}
