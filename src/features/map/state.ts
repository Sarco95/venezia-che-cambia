/**
 * Stato centralizzato dell'atlante: un solo store, condiviso da mappa, timeline,
 * confronto e pannelli. È serializzato nell'hash dell'URL per la condivisione.
 */
import type { Layer } from '../../lib/validation/manifest';

export type Modalita = 'esplora' | 'confronto' | 'cambiamenti' | 'area';
export type TipoConfronto = 'tendina' | 'affiancato';

export interface Vista {
  lng: number;
  lat: number;
  zoom: number;
  bearing: number;
}

export interface StatoAtlante {
  layerId: string;
  anno: number;
  modalita: Modalita;
  /** confronto: anno di destra (l'anno di sinistra è `anno`) */
  annoB: number;
  tipoConfronto: TipoConfronto;
  vista: Vista;
  territorio: string | null;
  /** modalità «Che cosa è cambiato?»: prodotto o confronto scelto (es. «ghsl-1975-2000», «residenti-1997-2025») */
  cambio: string | null;
}

export const VISTA_INIZIALE: Vista = { lng: 12.3155, lat: 45.4408, zoom: 10.4, bearing: 0 };

type Listener = () => void;

export interface Store {
  get(): StatoAtlante;
  set(patch: Partial<StatoAtlante>): void;
  subscribe(l: Listener): () => void;
}

export function createStore(iniziale: StatoAtlante): Store {
  let stato = iniziale;
  const ascoltatori = new Set<Listener>();
  return {
    get: () => stato,
    set(patch) {
      const prossimo = { ...stato, ...patch };
      if (
        Object.keys(patch).every((k) =>
          Object.is(prossimo[k as keyof StatoAtlante], stato[k as keyof StatoAtlante]),
        )
      )
        return;
      stato = prossimo;
      ascoltatori.forEach((l) => l());
    },
    subscribe(l) {
      ascoltatori.add(l);
      return () => ascoltatori.delete(l);
    },
  };
}

/** Anni documentati di un layer, in ordine. */
export function anniDi(layer: Layer): number[] {
  return layer.istanti.map((i) => i.anno);
}

/** Anno documentato più vicino a quello richiesto (a parità, il precedente). */
export function annoValido(layer: Layer, richiesto: number): number {
  const anni = anniDi(layer);
  let migliore = anni[0] ?? richiesto;
  for (const a of anni) {
    if (Math.abs(a - richiesto) < Math.abs(migliore - richiesto)) migliore = a;
  }
  return migliore;
}

const num = (s: string | null | undefined): number | null => {
  if (s == null || s.trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * Legge lo stato dall'hash (`#l=…&a=…&b=…&m=…&c=…&v=lng,lat,zoom,bearing&t=…`).
 * Ogni valore non valido viene sostituito con quello predefinito: l'URL non può
 * mai portare la mappa in uno stato che i dati non sostengono.
 */
export function leggiHash(hash: string, layers: Layer[], predefinito: StatoAtlante): StatoAtlante {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const layer =
    layers.find((l) => l.id === p.get('l')) ??
    layers.find((l) => l.id === predefinito.layerId) ??
    layers[0];
  if (!layer) return predefinito;
  const anni = anniDi(layer);
  const ultimo = anni[anni.length - 1] ?? predefinito.anno;
  const anno = annoValido(layer, num(p.get('a')) ?? predefinito.anno);
  const annoB = annoValido(layer, num(p.get('b')) ?? ultimo);
  const m = p.get('m');
  const modalita: Modalita =
    m === 'confronto' || m === 'cambiamenti' || m === 'area' ? m : 'esplora';
  const tipoConfronto: TipoConfronto = p.get('c') === 'affiancato' ? 'affiancato' : 'tendina';
  const v = (p.get('v') ?? '').split(',').map((x) => num(x));
  const [lng, lat, zoom, bearing] = v;
  const vista: Vista =
    lng != null && lat != null && zoom != null
      ? {
          lng: clamp(lng, 11.5, 13.2),
          lat: clamp(lat, 44.9, 45.9),
          zoom: clamp(zoom, 8, 18),
          bearing: bearing != null ? ((bearing % 360) + 360) % 360 : 0,
        }
      : predefinito.vista;
  const t = p.get('t');
  const territorio = t && /^[a-z0-9-]{1,40}$/.test(t) ? t : null;
  const cc = p.get('cc');
  const cambio = cc && /^[a-z0-9-]{3,40}$/.test(cc) ? cc : null;
  return { layerId: layer.id, anno, annoB, modalita, tipoConfronto, vista, territorio, cambio };
}

export function scriviHash(s: StatoAtlante): string {
  const p = new URLSearchParams();
  p.set('l', s.layerId);
  p.set('a', String(s.anno));
  if (s.modalita !== 'esplora') {
    p.set('m', s.modalita);
    p.set('b', String(s.annoB));
    if (s.tipoConfronto === 'affiancato') p.set('c', 'affiancato');
  }
  const v = s.vista;
  p.set(
    'v',
    [v.lng.toFixed(4), v.lat.toFixed(4), v.zoom.toFixed(2), Math.round(v.bearing)].join(','),
  );
  if (s.territorio) p.set('t', s.territorio);
  if (s.modalita === 'cambiamenti' && s.cambio) p.set('cc', s.cambio);
  return '#' + p.toString().replace(/%2C/g, ',');
}
