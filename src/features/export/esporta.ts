/**
 * Esportazione per i social: immagine PNG o video (MP4 dove il browser lo supporta, altrimenti
 * WebM) nei formati 16:9, 9:16 e 1:1, con identità del progetto, titolo, anno, natura del dato,
 * legenda, fonte e attribuzione sempre impressi nel file.
 *
 * Tutto avviene nel browser: una seconda mappa fuori schermo, alla dimensione esatta del file,
 * disegna ogni anno documentato; i fotogrammi vengono composti su un canvas 2D. Tra un anno e il
 * successivo il video passa per il nero del cartiglio: nessuna dissolvenza incrociata che possa
 * sembrare uno stato intermedio mai osservato.
 */
import type { Istante, Layer } from '../../lib/validation/manifest';
import { ControlloreMappa } from '../map/controller';
import type { Vista } from '../map/state';

export type Formato = '16:9' | '9:16' | '1:1';
export const DIMENSIONI: Record<Formato, [number, number]> = {
  '16:9': [1920, 1080],
  '9:16': [1080, 1920],
  '1:1': [1080, 1080],
};

export const NATURA_ESPORTAZIONE: Record<Istante['natura'], string | null> = {
  osservazione: null,
  stima: 'Stima',
  interpolazione: 'Epoca interpolata dalla fonte',
  proiezione: 'Proiezione, non un dato osservato',
  documento: 'Documento',
};

const C = {
  antracite: '#0A2A30',
  carta: '#E3EBE7',
  ocra: '#93A0FF',
  grafite: '#93ABAF',
};
// Archivo: il canvas accetta la larghezza come parola chiave di font-stretch nel font shorthand
const SERIF = 'Archivo, "Arial Narrow", sans-serif';
const SANS = 'Archivo, "Segoe UI", system-ui, sans-serif';

/** Zoom della mappa di esportazione: stessa estensione sul lato corto della vista corrente. */
export function zoomEsportazione(zoom: number, lato: number, latoVista: number): number {
  const z = zoom + Math.log2(lato / Math.max(1, latoVista));
  return Math.min(17, Math.max(8, z));
}

/** Primo formato video registrabile dal browser, MP4 preferito. */
export function sceltaMime(supporta: (m: string) => boolean): string | null {
  const candidati = [
    'video/mp4;codecs=avc1.640028',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return candidati.find((m) => supporta(m)) ?? null;
}

export function videoDisponibile(): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    'captureStream' in HTMLCanvasElement.prototype &&
    sceltaMime((m) => MediaRecorder.isTypeSupported(m)) !== null
  );
}

/**
 * Posizione nel video: indice dell'anno e opacità del nero di passaggio (0 = immagine piena).
 * Il primo anno entra dal nero, l'ultimo resta fermo fino alla fine.
 */
export function momento(t: number, n: number, durata: number): { i: number; nero: number } {
  const seg = durata / n;
  const i = Math.min(n - 1, Math.floor(t / seg));
  const u = t - i * seg;
  const f = Math.min(0.4, seg * 0.15);
  let nero = 0;
  if (u < f) nero = 1 - u / f;
  else if (i < n - 1 && u > seg - f) nero = (u - (seg - f)) / f;
  return { i, nero: Math.max(0, Math.min(1, nero)) };
}

export function nomeFile(
  layer: Layer,
  anni: number[],
  formato: Formato,
  est: string,
  durata?: number,
) {
  const periodo = anni.length > 1 ? `${anni[0]}-${anni[anni.length - 1]}` : String(anni[0]);
  const dur = durata ? `_${durata}s` : '';
  return `venezia-che-cambia_${layer.id}_${periodo}_${formato.replace(':', 'x')}${dur}.${est}`;
}

export interface Contesto {
  layer: Layer;
  vista: Vista;
  latoVista: number;
  basemap: string | null;
  territori: string | null;
  attribuzioneBase: string | null;
  titolo: string;
  formato: Formato;
}

function attendiIdle(c: ControlloreMappa, ms = 30000): Promise<void> {
  return new Promise((res) => {
    let fatto = false;
    const fine = () => {
      if (fatto) return;
      fatto = true;
      res();
    };
    c.map.once('idle', fine);
    c.map.triggerRepaint();
    setTimeout(fine, ms);
  });
}

/** Disegna gli anni richiesti su una mappa fuori schermo e restituisce un fotogramma per anno. */
export async function preparaFotogrammi(
  ctx: Contesto,
  anni: number[],
  onAvanzamento: (fatti: number, totale: number) => void,
  segnale?: AbortSignal,
): Promise<Map<number, ImageBitmap>> {
  const [w, h] = DIMENSIONI[ctx.formato];
  const div = document.createElement('div');
  div.setAttribute('aria-hidden', 'true');
  Object.assign(div.style, {
    position: 'fixed',
    left: '-30000px',
    top: '0',
    width: `${w}px`,
    height: `${h}px`,
    pointerEvents: 'none',
  });
  document.body.appendChild(div);
  const c = new ControlloreMappa({
    container: div,
    basemap: ctx.basemap,
    territori: ctx.territori,
    vista: { ...ctx.vista, zoom: zoomEsportazione(ctx.vista.zoom, Math.min(w, h), ctx.latoVista) },
    ridotto: true,
    interattiva: false,
    pixelRatio: 1,
    conservaBuffer: true,
  });
  const out = new Map<number, ImageBitmap>();
  try {
    await c.caricata;
    for (const [k, anno] of anni.entries()) {
      if (segnale?.aborted) throw new DOMException('annullato', 'AbortError');
      if (k === 0) await c.impostaLayer(ctx.layer, anno);
      else c.impostaAnno(anno);
      await attendiIdle(c);
      out.set(anno, await createImageBitmap(c.map.getCanvas()));
      onAvanzamento(k + 1, anni.length);
    }
  } finally {
    c.distruggi();
    div.remove();
  }
  return out;
}

function righe(g: CanvasRenderingContext2D, testo: string, larghezza: number): string[] {
  const parole = testo.split(/\s+/);
  const out: string[] = [];
  let r = '';
  for (const p of parole) {
    const prova = r ? `${r} ${p}` : p;
    if (g.measureText(prova).width > larghezza && r) {
      out.push(r);
      r = p;
    } else r = prova;
  }
  if (r) out.push(r);
  return out;
}

/** Compone un fotogramma completo: mappa, intestazione, cartiglio, legenda, fonti. */
export function componi(
  g: CanvasRenderingContext2D,
  img: ImageBitmap,
  ctx: Contesto,
  anno: number,
  anni: number[],
  nero = 0,
): void {
  const [W, H] = DIMENSIONI[ctx.formato];
  const S = Math.min(W, H);
  const m = Math.round(S * 0.045);
  const ist = ctx.layer.istanti.find((i) => i.anno === anno);
  g.clearRect(0, 0, W, H);
  g.drawImage(img, 0, 0, W, H);
  if (nero > 0) {
    g.fillStyle = C.antracite;
    g.globalAlpha = nero;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
  g.textBaseline = 'alphabetic';

  // intestazione: identità e titolo, su una fascia scura in alto
  const hTesta = Math.round(S * 0.13);
  g.fillStyle = 'rgba(10,42,48,0.86)';
  g.fillRect(0, 0, W, hTesta);
  g.fillStyle = C.carta;
  g.font = `expanded 700 ${Math.round(S * 0.026)}px ${SERIF}`;
  g.fillText('Venezia che cambia', m, Math.round(hTesta * 0.42));
  const sito = window.location.host;
  g.font = `400 ${Math.round(S * 0.018)}px ${SANS}`;
  g.fillStyle = C.grafite;
  g.fillText(sito, W - m - g.measureText(sito).width, Math.round(hTesta * 0.42));
  g.fillStyle = C.carta;
  g.font = `600 ${Math.round(S * 0.034)}px ${SANS}`;
  const titolo = righe(g, ctx.titolo, W - 2 * m)[0] ?? '';
  g.fillText(titolo, m, Math.round(hTesta * 0.82));

  // cartiglio: anno, natura, sensore, legenda
  const lc = Math.min(W - 2 * m, Math.round(S * 0.5));
  const pad = Math.round(S * 0.022);
  const corpo = Math.round(S * 0.021);
  const natura = ist ? NATURA_ESPORTAZIONE[ist.natura] : null;
  const dettagli = [
    ist?.sensore,
    ist?.data,
    ist?.risoluzione_m ? `${ist.risoluzione_m} m per pixel` : null,
  ]
    .filter(Boolean)
    .join(', ');
  const leg = ctx.layer.legenda;
  const classi = leg.tipo === 'classi' ? leg.classi.slice(0, 8) : [];
  const hLeg =
    leg.tipo === 'classi'
      ? Math.ceil(classi.length / 2) * corpo * 1.5 + corpo * 1.6
      : leg.tipo === 'continua'
        ? corpo * 4.2
        : corpo * 1.6;
  const hAnno = Math.round(S * 0.11);
  const hRighello = anni.length > 1 ? corpo * 2.2 : 0;
  const hFonti = Math.round(S * 0.07);
  const hCart =
    pad * 2 + hAnno + (natura ? corpo * 1.5 : 0) + (dettagli ? corpo * 1.5 : 0) + hLeg + hRighello;
  const x0 = m;
  const y0 = H - hFonti - m * 0.6 - hCart;
  g.fillStyle = 'rgba(10,42,48,0.92)';
  g.fillRect(x0, y0, lc, hCart);
  g.strokeStyle = 'rgba(227,235,231,0.5)';
  g.lineWidth = 1;
  g.strokeRect(x0 + 0.5, y0 + 0.5, lc - 1, hCart - 1);
  let y = y0 + pad + hAnno * 0.86;
  g.fillStyle = C.ocra;
  g.font = `condensed 800 ${hAnno}px ${SERIF}`;
  g.fillText(String(ist?.etichetta ?? anno), x0 + pad, y);
  y += corpo * 0.6;
  g.font = `400 ${corpo}px ${SANS}`;
  if (natura) {
    y += corpo * 1.2;
    g.fillStyle = C.ocra;
    g.fillText(natura, x0 + pad, y);
  }
  if (dettagli) {
    y += corpo * 1.4;
    g.fillStyle = C.carta;
    g.fillText(righe(g, dettagli, lc - 2 * pad)[0] ?? '', x0 + pad, y);
  }
  // legenda
  y += corpo * 1.6;
  g.fillStyle = C.grafite;
  g.font = `600 ${Math.round(corpo * 0.9)}px ${SANS}`;
  g.fillText(leg.titolo, x0 + pad, y);
  g.font = `400 ${Math.round(corpo * 0.9)}px ${SANS}`;
  if (leg.tipo === 'classi') {
    const col = (lc - 2 * pad) / 2;
    classi.forEach((cl, k) => {
      const cx = x0 + pad + (k % 2) * col;
      const cy = y + corpo * 0.6 + Math.floor(k / 2) * corpo * 1.5;
      g.fillStyle = cl.colore;
      g.fillRect(cx, cy, corpo, corpo);
      g.fillStyle = C.carta;
      g.fillText(
        righe(g, cl.etichetta, col - corpo * 1.6)[0] ?? '',
        cx + corpo * 1.4,
        cy + corpo * 0.85,
      );
    });
    y += Math.ceil(classi.length / 2) * corpo * 1.5;
  } else if (leg.tipo === 'continua') {
    const bx = x0 + pad;
    const bw = lc - 2 * pad;
    const by = y + corpo * 0.7;
    const grad = g.createLinearGradient(bx, 0, bx + bw, 0);
    for (const [v, col] of leg.stops) {
      grad.addColorStop((v - leg.min) / (leg.max - leg.min || 1), col);
    }
    g.fillStyle = grad;
    g.fillRect(bx, by, bw, corpo * 0.9);
    g.fillStyle = C.carta;
    g.fillText(`${leg.min} ${leg.unita}`, bx, by + corpo * 2.2);
    const t = `${leg.max} ${leg.unita}`;
    g.fillText(t, bx + bw - g.measureText(t).width, by + corpo * 2.2);
    y += corpo * 2.6;
  } else {
    y += corpo * 0.2;
  }
  // righello degli anni documentati (solo video e serie)
  if (anni.length > 1) {
    const rx = x0 + pad;
    const rw = lc - 2 * pad;
    const ry = y0 + hCart - pad - corpo * 0.4;
    const a0 = anni[0] ?? anno;
    const a1 = anni[anni.length - 1] ?? anno;
    g.strokeStyle = 'rgba(227,235,231,0.45)';
    g.beginPath();
    g.moveTo(rx, ry);
    g.lineTo(rx + rw, ry);
    g.stroke();
    for (const a of anni) {
      const x = rx + ((a - a0) / (a1 - a0 || 1)) * rw;
      const att = a === anno;
      g.fillStyle = att ? C.ocra : 'rgba(227,235,231,0.7)';
      g.fillRect(
        x - (att ? 2 : 1),
        ry - (att ? corpo * 0.9 : corpo * 0.5),
        att ? 4 : 2,
        att ? corpo * 0.9 : corpo * 0.5,
      );
    }
  }

  // fonti e attribuzione, in basso su tutta la larghezza
  const attr = [`Dati: ${ctx.layer.attribuzione}`, ctx.attribuzioneBase]
    .filter(Boolean)
    .join(' · ');
  g.fillStyle = 'rgba(10,42,48,0.86)';
  g.fillRect(0, H - hFonti, W, hFonti);
  g.fillStyle = C.carta;
  const fs = Math.round(S * 0.0165);
  g.font = `400 ${fs}px ${SANS}`;
  const rr = righe(g, attr, W - 2 * m).slice(0, 2);
  rr.forEach((r, k) => g.fillText(r, m, H - hFonti + fs * 1.6 + k * fs * 1.35));
}

export async function caricaFont(): Promise<void> {
  if (!('fonts' in document)) return;
  await Promise.all([
    document.fonts.load(`condensed 800 80px Archivo`),
    document.fonts.load(`600 30px Archivo`),
    document.fonts.load(`400 20px Archivo`),
  ]).catch(() => undefined);
}

export async function immaginePng(
  ctx: Contesto,
  fotogramma: ImageBitmap,
  anno: number,
): Promise<Blob> {
  const [W, H] = DIMENSIONI[ctx.formato];
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) throw new Error('Canvas 2D non disponibile');
  componi(g, fotogramma, ctx, anno, [anno]);
  return new Promise((res, rej) =>
    cv.toBlob((b) => (b ? res(b) : rej(new Error('PNG non generato'))), 'image/png'),
  );
}

/** Registra il video in tempo reale (la scheda deve restare in primo piano). */
export async function video(
  ctx: Contesto,
  fotogrammi: Map<number, ImageBitmap>,
  anni: number[],
  durata: number,
  onAvanzamento: (secondi: number) => void,
  segnale?: AbortSignal,
): Promise<{ blob: Blob; estensione: string }> {
  const mime = sceltaMime((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('Il browser non può registrare video');
  const [W, H] = DIMENSIONI[ctx.formato];
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) throw new Error('Canvas 2D non disponibile');
  const disegna = (t: number) => {
    const { i, nero } = momento(t, anni.length, durata);
    const anno = anni[i];
    const img = anno != null ? fotogrammi.get(anno) : undefined;
    if (img && anno != null) componi(g, img, ctx, anno, anni, nero);
  };
  disegna(0);
  const flusso = cv.captureStream(30);
  const rec = new MediaRecorder(flusso, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
  const pezzi: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size) pezzi.push(e.data);
  };
  const finito = new Promise<void>((res) => (rec.onstop = () => res()));
  rec.start(1000);
  const t0 = performance.now();
  await new Promise<void>((res) => {
    let ultimo = -1;
    const passo = () => {
      const t = (performance.now() - t0) / 1000;
      if (segnale?.aborted || t >= durata) {
        disegna(Math.min(t, durata));
        res();
        return;
      }
      disegna(t);
      const s = Math.floor(t);
      if (s !== ultimo) onAvanzamento((ultimo = s));
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
  rec.stop();
  flusso.getTracks().forEach((tr) => tr.stop());
  await finito;
  if (segnale?.aborted) throw new DOMException('annullato', 'AbortError');
  return {
    blob: new Blob(pezzi, { type: mime.split(';')[0] ?? mime }),
    estensione: mime.startsWith('video/mp4') ? 'mp4' : 'webm',
  };
}
