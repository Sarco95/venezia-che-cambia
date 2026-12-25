/**
 * Mappa di riserva senza WebGL: disegna su un canvas 2D le tessere raster degli stessi archivi
 * PMTiles usati da MapLibre (immagini satellitari, carte, livelli dei cambiamenti). Permette di
 * spostarsi, ingrandire, confrontare due date con la linea di divisione e seguire i percorsi.
 * Non disegna i livelli vettoriali né i toponimi: lo dichiara l'interfaccia.
 */
import { PMTiles } from 'pmtiles';
import type { Riquadro } from './tipi';

const TS = 512;
const archivi = new Map<string, PMTiles>();
const tessere = new Map<string, ImageBitmap | 'mancante' | Promise<void>>();

function archivio(url: string): PMTiles {
  let p = archivi.get(url);
  if (!p) {
    p = new PMTiles(url);
    archivi.set(url, p);
  }
  return p;
}

const mx = (lng: number) => (lng + 180) / 360;
const my = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const lngDa = (x: number) => x * 360 - 180;
const latDa = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

export interface StratoSemplice {
  url: string;
  minzoom: number;
  maxzoom: number;
  bounds: Riquadro;
  opacita?: number;
}

export class MappaSemplice {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  /** centro in coordinate mercatore normalizzate 0–1 */
  private cx = mx(12.33);
  private cy = my(45.44);
  private z = 11;
  private sinistra: StratoSemplice[] = [];
  private destra: StratoSemplice[] = [];
  private divisore = 0.5;
  private richiesta = 0;
  private animazione = 0;
  private puntatori = new Map<number, { x: number; y: number }>();
  private osservatore: ResizeObserver;
  readonly minZ = 9;
  readonly maxZ = 15;

  constructor(private canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('canvas 2D non disponibile');
    this.ctx = c;
    this.osservatore = new ResizeObserver(() => this.misura());
    this.osservatore.observe(canvas);
    this.misura();
    canvas.addEventListener('pointerdown', this.giu);
    canvas.addEventListener('pointermove', this.muovi);
    canvas.addEventListener('pointerup', this.su);
    canvas.addEventListener('pointercancel', this.su);
    canvas.addEventListener('wheel', this.rotella, { passive: false });
  }

  distruggi(): void {
    this.osservatore.disconnect();
    cancelAnimationFrame(this.richiesta);
    cancelAnimationFrame(this.animazione);
  }

  private misura(): void {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.ridisegna();
  }

  imposta(sinistra: StratoSemplice[], destra: StratoSemplice[], divisore: number): void {
    this.sinistra = sinistra;
    this.destra = destra;
    this.divisore = divisore;
    this.ridisegna();
  }

  /** Inquadra un riquadro [ovest, sud, est, nord], con un breve volo se richiesto. */
  inquadra(b: Riquadro, anima: boolean): void {
    const [o, s, e, n] = b;
    const tx = (mx(o) + mx(e)) / 2;
    const ty = (my(n) + my(s)) / 2;
    const dx = mx(e) - mx(o);
    const dy = my(s) - my(n);
    const tz = Math.min(
      this.maxZ,
      Math.max(
        this.minZ,
        Math.log2(Math.min((this.w * 0.86) / (dx * TS), (this.h * 0.8) / (dy * TS))),
      ),
    );
    if (!anima) {
      this.cx = tx;
      this.cy = ty;
      this.z = tz;
      this.ridisegna();
      return;
    }
    const [x0, y0, z0] = [this.cx, this.cy, this.z];
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / 1400);
      const e2 = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      this.cx = x0 + (tx - x0) * e2;
      this.cy = y0 + (ty - y0) * e2;
      this.z = z0 + (tz - z0) * e2;
      this.ridisegna();
      if (k < 1) this.animazione = requestAnimationFrame(passo);
    };
    cancelAnimationFrame(this.animazione);
    this.animazione = requestAnimationFrame(passo);
  }

  zoom(delta: number, px = this.w / 2, py = this.h / 2): void {
    const nz = Math.min(this.maxZ, Math.max(this.minZ, this.z + delta));
    const scala = TS * 2 ** this.z;
    const ax = this.cx + (px - this.w / 2) / scala;
    const ay = this.cy + (py - this.h / 2) / scala;
    const nscala = TS * 2 ** nz;
    this.cx = ax - (px - this.w / 2) / nscala;
    this.cy = ay - (py - this.h / 2) / nscala;
    this.z = nz;
    this.ridisegna();
  }

  get centro(): { lng: number; lat: number; zoom: number } {
    return { lng: lngDa(this.cx), lat: latDa(this.cy), zoom: this.z };
  }

  private giu = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.puntatori.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  private muovi = (e: PointerEvent) => {
    const p = this.puntatori.get(e.pointerId);
    if (!p) return;
    if (this.puntatori.size === 2) {
      const [a, b] = [...this.puntatori.values()];
      if (!a || !b) return;
      const d0 = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = e.clientX;
      p.y = e.clientY;
      const d1 = Math.hypot(a.x - b.x, a.y - b.y);
      if (d0 > 0) this.zoom(Math.log2(d1 / d0));
      return;
    }
    const scala = TS * 2 ** this.z;
    this.cx -= (e.clientX - p.x) / scala;
    this.cy -= (e.clientY - p.y) / scala;
    p.x = e.clientX;
    p.y = e.clientY;
    this.ridisegna();
  };

  private su = (e: PointerEvent) => {
    this.puntatori.delete(e.pointerId);
  };

  private rotella = (e: WheelEvent) => {
    e.preventDefault();
    const r = this.canvas.getBoundingClientRect();
    this.zoom(-e.deltaY / 400, e.clientX - r.left, e.clientY - r.top);
  };

  ridisegna(): void {
    cancelAnimationFrame(this.richiesta);
    this.richiesta = requestAnimationFrame(() => this.disegna());
  }

  private disegna(): void {
    const { ctx, w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1517';
    ctx.fillRect(0, 0, w, h);
    const xDiv = w * this.divisore;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, xDiv, h);
    ctx.clip();
    for (const s of this.sinistra) this.strato(s);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(xDiv, 0, w - xDiv, h);
    ctx.clip();
    for (const s of this.destra) this.strato(s);
    ctx.restore();
  }

  private strato(s: StratoSemplice): void {
    const tz = Math.max(s.minzoom, Math.min(s.maxzoom, Math.round(this.z)));
    const n = 2 ** tz;
    const scalaZ = TS * 2 ** this.z;
    const lato = (TS * 2 ** this.z) / n;
    const x0 = this.cx * scalaZ - this.w / 2;
    const y0 = this.cy * scalaZ - this.h / 2;
    const [o, su, e, no] = s.bounds;
    const txMin = Math.max(Math.floor(x0 / lato), Math.floor(mx(o) * n));
    const txMax = Math.min(Math.floor((x0 + this.w) / lato), Math.floor(mx(e) * n));
    const tyMin = Math.max(Math.floor(y0 / lato), Math.floor(my(no) * n));
    const tyMax = Math.min(Math.floor((y0 + this.h) / lato), Math.floor(my(su) * n));
    this.ctx.globalAlpha = s.opacita ?? 1;
    for (let tx = txMin; tx <= txMax; tx++) {
      for (let ty = tyMin; ty <= tyMax; ty++) {
        const img = this.tessera(s.url, tz, tx, ty);
        const px = tx * lato - x0;
        const py = ty * lato - y0;
        if (img) {
          this.ctx.drawImage(img, px, py, lato + 0.5, lato + 0.5);
        } else {
          // in attesa: la tessera madre già in memoria, ingrandita
          for (let k = 1; k <= 3 && tz - k >= s.minzoom; k++) {
            const f = 2 ** k;
            const madre = this.cache(s.url, tz - k, Math.floor(tx / f), Math.floor(ty / f));
            if (madre instanceof ImageBitmap) {
              const sx = ((tx % f) * madre.width) / f;
              const sy = ((ty % f) * madre.height) / f;
              this.ctx.drawImage(
                madre,
                sx,
                sy,
                madre.width / f,
                madre.height / f,
                px,
                py,
                lato + 0.5,
                lato + 0.5,
              );
              break;
            }
          }
        }
      }
    }
    this.ctx.globalAlpha = 1;
  }

  private cache(url: string, z: number, x: number, y: number) {
    return tessere.get(`${url}|${z}|${x}|${y}`);
  }

  private tessera(url: string, z: number, x: number, y: number): ImageBitmap | null {
    const k = `${url}|${z}|${x}|${y}`;
    const v = tessere.get(k);
    if (v instanceof ImageBitmap) return v;
    if (v) return null;
    tessere.set(
      k,
      archivio(url)
        .getZxy(z, x, y)
        .then(async (r) => {
          if (!r?.data) {
            tessere.set(k, 'mancante');
            return;
          }
          tessere.set(k, await createImageBitmap(new Blob([r.data])));
          this.ridisegna();
        })
        .catch(() => {
          tessere.set(k, 'mancante');
        }),
    );
    return null;
  }
}
