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
  type GeoJSONSource,
} from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Istante, Layer } from '../../lib/validation/manifest';
import type { ProdottoCambiamento } from '../analytics/tipi';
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
  /** esportazione: densità di pixel fissa e buffer conservato per leggere il canvas */
  pixelRatio?: number;
  conservaBuffer?: boolean;
}

export class ControlloreMappa {
  readonly map: MLMap;
  private layer: Layer | null = null;
  private anno: number | null = null;
  private pronta: Promise<void>;
  private readonly ridotto: boolean;
  private readonly basemap: boolean;
  private readonly territoriUrl: string | null;
  private territoriDati: Promise<GeoJSON.FeatureCollection | null> | null = null;

  constructor(o: OpzioniMappa) {
    predisponiMapLibre();
    this.ridotto = o.ridotto;
    this.basemap = !!o.basemap;
    this.territoriUrl = o.territori ? urlDati(o.territori) : null;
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
      ...(o.pixelRatio ? { pixelRatio: o.pixelRatio } : {}),
      ...(o.conservaBuffer
        ? { canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } }
        : {}),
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

  /** Toglie il livello tematico (per esempio entrando nella modalità «Che cosa è cambiato?»). */
  async svuota(): Promise<void> {
    await this.pronta;
    this.rimuoviLayerCorrente();
    this.anno = null;
  }

  /**
   * Mostra un prodotto di variazione con un'accensione progressiva (una sola volta), oppure lo
   * rimuove se `prodotto` è null. Le aree stabili restano trasparenti: si vede solo ciò che cambia.
   */
  async mostraCambiamento(prodotto: ProdottoCambiamento | null): Promise<void> {
    await this.pronta;
    for (const id of ['cambio', 'cambio-bordo'])
      if (this.map.getLayer(id)) this.map.removeLayer(id);
    if (this.map.getSource('cambio')) this.map.removeSource('cambio');
    if (!prodotto) return;
    const vettoriale = prodotto.tipo === 'vettoriale';
    this.map.addSource('cambio', {
      type: vettoriale ? 'vector' : 'raster',
      url: `pmtiles://${urlDati(prodotto.sorgente)}`,
      ...(vettoriale ? {} : { tileSize: 512 }),
    });
    const prima = ['confini-municipalita', PRIMO_SUPERIORE].find((id) => this.map.getLayer(id));
    const durata = this.ridotto ? 0 : 1400;
    if (vettoriale) {
      const [sourceLayer = 'transizioni', prop = 'tipo'] = (prodotto.codifica ?? '').split(':');
      const colori: string[] = [];
      for (const v of prodotto.legenda) colori.push(String(v.valore), v.colore);
      this.map.addLayer(
        {
          id: 'cambio',
          type: 'fill',
          source: 'cambio',
          'source-layer': sourceLayer,
          paint: {
            'fill-color': ['match', ['get', prop], ...colori, '#8b9599'] as unknown as string,
            'fill-opacity': 0,
            'fill-opacity-transition': { duration: durata, delay: 0 },
          },
        },
        prima,
      );
      this.map.addLayer(
        {
          id: 'cambio-bordo',
          type: 'line',
          source: 'cambio',
          'source-layer': sourceLayer,
          minzoom: 13,
          paint: { 'line-color': '#F1E9DA', 'line-width': 0.6, 'line-opacity': 0.6 },
        },
        prima,
      );
    } else {
      this.map.addLayer(
        {
          id: 'cambio',
          type: 'raster',
          source: 'cambio',
          paint: {
            'raster-opacity': 0,
            'raster-opacity-transition': { duration: durata, delay: 0 },
            'raster-resampling': 'nearest',
          },
        },
        prima,
      );
    }
    const prop = vettoriale ? 'fill-opacity' : 'raster-opacity';
    requestAnimationFrame(
      () =>
        this.map.getLayer('cambio') &&
        this.map.setPaintProperty('cambio', prop, vettoriale ? 0.85 : 1),
    );
  }

  /** Coropleta della variazione demografica per quartiere (valori in %, calcolati nel browser). */
  async mostraVariazioneQuartieri(valori: Record<string, number | null> | null): Promise<void> {
    await this.pronta;
    for (const id of ['quartieri-var', 'quartieri-var-bordo'])
      if (this.map.getLayer(id)) this.map.removeLayer(id);
    if (!valori || !this.map.getSource('territori')) return;
    const coppie: (string | number)[] = [];
    for (const [id, v] of Object.entries(valori))
      if (v != null && Number.isFinite(v)) coppie.push(id, v);
    if (coppie.length === 0) return;
    const prima = ['confini-municipalita', PRIMO_SUPERIORE].find((id) => this.map.getLayer(id));
    const variazione = ['match', ['get', 'id'], ...coppie, -999] as unknown as number;
    this.map.addLayer(
      {
        id: 'quartieri-var',
        type: 'fill',
        source: 'territori',
        filter: ['==', ['get', 'tipo'], 'quartiere'],
        paint: {
          'fill-color': [
            'case',
            ['==', variazione, -999],
            'rgba(0,0,0,0)',
            [
              'interpolate',
              ['linear'],
              variazione,
              -30,
              '#2f6177',
              -10,
              '#7fb3ad',
              0,
              '#e8e1d3',
              10,
              '#e3b778',
              30,
              '#c85d4b',
            ],
          ] as unknown as string,
          'fill-opacity': 0,
          'fill-opacity-transition': { duration: this.ridotto ? 0 : 1200, delay: 0 },
        },
      },
      prima,
    );
    this.map.addLayer(
      {
        id: 'quartieri-var-bordo',
        type: 'line',
        source: 'territori',
        filter: ['==', ['get', 'tipo'], 'quartiere'],
        paint: { 'line-color': '#151C20', 'line-width': 1 },
      },
      prima,
    );
    requestAnimationFrame(
      () =>
        this.map.getLayer('quartieri-var') &&
        this.map.setPaintProperty('quartieri-var', 'fill-opacity', 0.78),
    );
  }

  /** Inquadra un territorio (comune, municipalità, quartiere) usando le geometrie pubblicate. */
  async inquadra(id: string, animato = true): Promise<boolean> {
    if (!this.territoriUrl) return false;
    this.territoriDati ??= fetch(this.territoriUrl)
      .then((r) => (r.ok ? (r.json() as Promise<GeoJSON.FeatureCollection>) : null))
      .catch(() => null);
    const fc = await this.territoriDati;
    const f = fc?.features.find((x) => x.properties?.['id'] === id);
    if (!f) return false;
    let [w, s, e, n] = [180, 90, -180, -90];
    const visita = (c: unknown): void => {
      if (Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number') {
        w = Math.min(w, c[0]);
        e = Math.max(e, c[0]);
        s = Math.min(s, c[1]);
        n = Math.max(n, c[1]);
      } else if (Array.isArray(c)) c.forEach(visita);
    };
    const g = f.geometry;
    if (g.type === 'Polygon' || g.type === 'MultiPolygon') visita(g.coordinates);
    this.map.fitBounds(
      [
        [w, s],
        [e, n],
      ],
      { padding: 48, duration: animato && !this.ridotto ? 1200 : 0, maxZoom: 15 },
    );
    await this.evidenzia(id);
    return true;
  }

  /** Evidenzia il contorno di un territorio (o toglie l'evidenza con null). */
  async evidenzia(id: string | null): Promise<void> {
    await this.pronta;
    if (this.map.getLayer('evidenza')) this.map.removeLayer('evidenza');
    if (!id || !this.map.getSource('territori')) return;
    this.map.addLayer(
      {
        id: 'evidenza',
        type: 'line',
        source: 'territori',
        filter: ['==', ['get', 'id'], id],
        paint: { 'line-color': '#D9AE72', 'line-width': 2.5 },
      },
      this.map.getLayer(PRIMO_SUPERIORE) ? PRIMO_SUPERIORE : undefined,
    );
  }

  /** Disegna l'area tracciata dall'utente: linea aperta mentre si disegna, poligono quando chiusa. */
  async mostraArea(punti: [number, number][], chiusa: boolean): Promise<void> {
    await this.pronta;
    const anello = chiusa && punti.length >= 3 ? [...punti, punti[0] as [number, number]] : punti;
    const dati: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        ...(anello.length >= 2
          ? [
              {
                type: 'Feature' as const,
                properties: {},
                geometry:
                  chiusa && punti.length >= 3
                    ? { type: 'Polygon' as const, coordinates: [anello] }
                    : { type: 'LineString' as const, coordinates: anello },
              },
            ]
          : []),
        ...punti.map((c) => ({
          type: 'Feature' as const,
          properties: { vertice: 1 },
          geometry: { type: 'Point' as const, coordinates: c },
        })),
      ],
    };
    const src = this.map.getSource('area') as GeoJSONSource | undefined;
    if (src) {
      src.setData(dati);
      return;
    }
    this.map.addSource('area', { type: 'geojson', data: dati });
    this.map.addLayer({
      id: 'area-riempimento',
      type: 'fill',
      source: 'area',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': '#D9AE72', 'fill-opacity': 0.12 },
    });
    this.map.addLayer({
      id: 'area-linea',
      type: 'line',
      source: 'area',
      filter: ['!=', ['geometry-type'], 'Point'],
      paint: { 'line-color': '#D9AE72', 'line-width': 2, 'line-dasharray': [3, 1.5] },
    });
    this.map.addLayer({
      id: 'area-vertici',
      type: 'circle',
      source: 'area',
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': 4,
        'circle-color': '#151C20',
        'circle-stroke-color': '#D9AE72',
        'circle-stroke-width': 2,
      },
    });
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
