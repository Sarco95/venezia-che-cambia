/**
 * Controllo imperativo di un'istanza MapLibre. Una sola istanza per riquadro, mai
 * reinizializzata: al cambio di anno o di layer si modificano sorgenti e opacità.
 */
import {
  Map as MapLibreMap,
  addProtocol,
  setWorkerUrl,
  type Map as MLMap,
  type LayerSpecification,
} from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Istante, Layer } from '../../lib/validation/manifest';
import { layerConfini, layerSuperiori, PRIMO_SUPERIORE, stileBase } from './style';
import type { Vista } from './state';

let protocolloRegistrato = false;

export function predisponiMapLibre(): void {
  if (protocolloRegistrato) return;
  setWorkerUrl(workerUrl);
  const protocol = new Protocol({ metadata: false });
  addProtocol('pmtiles', protocol.tile);
  protocolloRegistrato = true;
}

export function webglDisponibile(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Risolve una sorgente del manifest in URL assoluto per MapLibre. */
export function urlDati(sorgente: string): string {
  if (/^https?:\/\//.test(sorgente)) return sorgente;
  return new URL(`/data/${sorgente.replace(/^\/+/, '')}`, window.location.origin).href;
}

const idSorgente = (layer: Layer, ist: Istante) => `d-${layer.id}-${ist.anno}`;

export interface OpzioniMappa {
  container: HTMLElement;
  basemap: string | null;
  territori: string | null;
  vista: Vista;
  interattiva?: boolean;
  /** riduzione del movimento: niente dissolvenze né voli animati */
  ridotto: boolean;
}

export class ControlloreMappa {
  readonly map: MLMap;
  private layer: Layer | null = null;
  private anno: number | null = null;
  private pronta: Promise<void>;
  private readonly ridotto: boolean;
  private readonly basemap: boolean;

  constructor(o: OpzioniMappa) {
    predisponiMapLibre();
    this.ridotto = o.ridotto;
    this.basemap = !!o.basemap;
    this.map = new MapLibreMap({
      container: o.container,
      style: stileBase(
        o.basemap ? urlDati(o.basemap) : null,
        `${window.location.origin}/glyphs/{fontstack}/{range}.pbf`,
      ),
      center: [o.vista.lng, o.vista.lat],
      zoom: o.vista.zoom,
      bearing: o.vista.bearing,
      minZoom: 8,
      maxZoom: 17,
      maxBounds: [
        [11.4, 44.85],
        [13.3, 45.95],
      ],
      attributionControl: false,
      interactive: o.interattiva ?? true,
      fadeDuration: o.ridotto ? 0 : 200,
      dragRotate: true,
      pitchWithRotate: false,
      touchPitch: false,
    });
    this.map.touchZoomRotate.enableRotation();
    this.pronta = new Promise((resolve) => {
      this.map.once('load', () => {
        const confini = layerConfini(o.territori ? urlDati(o.territori) : null);
        if (confini) {
          this.map.addSource('territori', {
            type: 'geojson',
            data: confini.sorgente,
            attribution: 'Confini: Istat (CC BY 4.0)',
          });
          for (const l of confini.layers) this.map.addLayer(l);
        }
        for (const l of layerSuperiori(this.basemap)) this.map.addLayer(l);
        resolve();
      });
    });
  }

  get caricata(): Promise<void> {
    return this.pronta;
  }

  /** Imposta il layer tematico; aggiunge le sorgenti solo per gli istanti necessari. */
  async impostaLayer(layer: Layer, anno: number): Promise<void> {
    await this.pronta;
    if (this.layer?.id !== layer.id) {
      this.rimuoviLayerCorrente();
      this.layer = layer;
      this.anno = null;
    }
    this.impostaAnno(anno);
  }

  private rimuoviLayerCorrente(): void {
    if (!this.layer) return;
    for (const ist of this.layer.istanti) {
      const id = idSorgente(this.layer, ist);
      if (this.map.getLayer(id)) this.map.removeLayer(id);
      if (this.map.getSource(id)) this.map.removeSource(id);
    }
    this.layer = null;
  }

  private assicuraIstante(layer: Layer, ist: Istante): string {
    const id = idSorgente(layer, ist);
    const vettoriale = layer.tipo === 'vettoriale';
    if (!this.map.getSource(id)) {
      this.map.addSource(id, {
        type: vettoriale ? 'vector' : 'raster',
        url: `pmtiles://${urlDati(ist.sorgente)}`,
        ...(vettoriale ? {} : { tileSize: 512 }),
        attribution: layer.attribuzione,
      });
    }
    if (!this.map.getLayer(id)) {
      const durata = this.ridotto ? 0 : 650;
      let spec: LayerSpecification;
      if (vettoriale) {
        const [sourceLayer = 'dati', proprieta = 'classe'] = (layer.codifica ?? '').split(':');
        const colori: (string | number)[] = [];
        if (layer.legenda.tipo === 'classi') {
          for (const c of layer.legenda.classi) colori.push(String(c.valore), c.colore);
        }
        spec = {
          id,
          type: 'fill',
          source: id,
          'source-layer': sourceLayer,
          paint: {
            'fill-color': [
              'match',
              ['to-string', ['get', proprieta]],
              ...colori,
              'rgba(0,0,0,0)',
            ] as unknown as string,
            'fill-opacity': 0,
            'fill-opacity-transition': { duration: durata, delay: 0 },
            'fill-antialias': false,
          },
        };
      } else {
        spec = {
          id,
          type: 'raster',
          source: id,
          paint: {
            'raster-opacity': 0,
            'raster-opacity-transition': { duration: durata, delay: 0 },
            'raster-fade-duration': this.ridotto ? 0 : 150,
            // classi discrete: nessuna interpolazione inventata tra i pixel
            'raster-resampling': layer.tipo === 'raster' ? 'linear' : 'nearest',
          },
        };
      }
      const prima = ['confini-municipalita', PRIMO_SUPERIORE].find((id) => this.map.getLayer(id));
      this.map.addLayer(spec, prima);
    }
    return id;
  }

  private opacita(layer: Layer): 'fill-opacity' | 'raster-opacity' {
    return layer.tipo === 'vettoriale' ? 'fill-opacity' : 'raster-opacity';
  }

  /**
   * Mostra l'istante dell'anno indicato con una dissolvenza riconoscibile (non un morphing)
   * e precarica l'istante successivo e quello precedente con opacità nulla.
   */
  impostaAnno(anno: number): void {
    const layer = this.layer;
    if (!layer) return;
    const i = layer.istanti.findIndex((x) => x.anno === anno);
    if (i === -1) return;
    const vicini = new Set([i - 1, i, i + 1].filter((k) => k >= 0 && k < layer.istanti.length));
    layer.istanti.forEach((ist, k) => {
      const id = idSorgente(layer, ist);
      if (vicini.has(k)) {
        this.assicuraIstante(layer, ist);
        this.map.setPaintProperty(
          id,
          this.opacita(layer),
          k === i ? (layer.tipo === 'vettoriale' ? 0.82 : 1) : 0,
        );
      } else if (this.map.getLayer(id) && ist.anno !== this.anno) {
        // libera memoria GPU per gli istanti lontani
        this.map.removeLayer(id);
        this.map.removeSource(id);
      }
    });
    this.anno = anno;
  }

  vaiA(v: Vista, animato = true): void {
    const opts = { center: [v.lng, v.lat] as [number, number], zoom: v.zoom, bearing: v.bearing };
    if (animato && !this.ridotto) this.map.flyTo({ ...opts, duration: 1400, essential: false });
    else this.map.jumpTo(opts);
  }

  vista(): Vista {
    const c = this.map.getCenter();
    return { lng: c.lng, lat: c.lat, zoom: this.map.getZoom(), bearing: this.map.getBearing() };
  }

  distruggi(): void {
    this.map.remove();
  }
}

/**
 * Sincronizza due mappe (confronto prima/dopo): centro, zoom e orientamento identici.
 * Restituisce la funzione per annullare la sincronizzazione.
 */
export function sincronizza(a: MLMap, b: MLMap): () => void {
  let attivo: MLMap | null = null;
  const copia = (da: MLMap, a2: MLMap) => () => {
    if (attivo && attivo !== da) return;
    attivo = da;
    a2.jumpTo({
      center: da.getCenter(),
      zoom: da.getZoom(),
      bearing: da.getBearing(),
      pitch: da.getPitch(),
    });
    attivo = null;
  };
  const ab = copia(a, b);
  const ba = copia(b, a);
  a.on('move', ab);
  b.on('move', ba);
  ab();
  return () => {
    a.off('move', ab);
    b.off('move', ba);
  };
}
