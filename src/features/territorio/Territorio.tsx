/**
 * Macchina del tempo territoriale: due date dello stesso territorio, allineate sulla stessa
 * mappa e divise da una linea trascinabile; zoom e spostamento sono sempre sincronizzati.
 * Sopra l'immagine più recente si possono accendere i cambiamenti misurati (superficie
 * edificata, acqua e terra, copertura del suolo), ciascuno con il suo periodo e la sua fonte.
 * I percorsi guidati portano sui luoghi dove la trasformazione è più evidente.
 * Senza WebGL la stessa esperienza funziona su canvas 2D (mappaSemplice.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MLMap, LayerSpecification } from 'maplibre-gl';
import { Map as MapLibreMap } from 'maplibre-gl';
import { predisponiMapLibre, sincronizza, urlDati, webglDisponibile } from '../map/controller';
import { layerSuperiori, PRIMO_SUPERIORE, stileBase } from '../map/style';
import { MappaSemplice, type StratoSemplice } from './mappaSemplice';
import type { Epoca, Riquadro, Sovrapposizione, Tappa } from './tipi';
import './territorio.css';

interface Props {
  epoche: Epoca[];
  sovrapposizioni: Sovrapposizione[];
  tappe: Tappa[];
  basemap: string | null;
  confine: string | null;
  comune: Riquadro;
}

interface Stato {
  prima: string;
  dopo: string;
  sopra: string | null;
  tappa: string | null;
}

const ridotto = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function leggiHash(epoche: Epoca[], sovr: Sovrapposizione[], tappe: Tappa[]): Partial<Stato> {
  const p = new URLSearchParams(window.location.hash.slice(1));
  const ok = (id: string | null, elenco: { id: string }[]) =>
    id && elenco.some((x) => x.id === id) ? id : undefined;
  const out: Partial<Stato> = {};
  const pr = ok(p.get('p'), epoche);
  const d = ok(p.get('d'), epoche);
  const s = ok(p.get('s'), sovr);
  const t = ok(p.get('t'), tappe);
  if (pr) out.prima = pr;
  if (d) out.dopo = d;
  if (s) out.sopra = s;
  if (t) out.tappa = t;
  return out;
}

const idEp = (e: Epoca) => `ep-${e.id}`;
const ID_SOPRA = 'sopra';

function aggiungiEpoca(map: MLMap, e: Epoca): void {
  const id = idEp(e);
  if (!map.getSource(id)) {
    map.addSource(id, {
      type: 'raster',
      url: `pmtiles://${urlDati(e.sorgente)}`,
      tileSize: 512,
      attribution: e.attribuzione,
    });
  }
  if (!map.getLayer(id)) {
    map.addLayer(
      {
        id,
        type: 'raster',
        source: id,
        paint: {
          'raster-opacity': 0,
          'raster-opacity-transition': { duration: 0, delay: 0 },
          'raster-fade-duration': 0,
          'raster-resampling': 'linear',
        },
      },
      map.getLayer('confine-comune') ? 'confine-comune' : PRIMO_SUPERIORE,
    );
  }
}

function mostraEpoca(map: MLMap, epoche: Epoca[], id: string): void {
  const i = epoche.findIndex((e) => e.id === id);
  // l'epoca richiesta e le due vicine (per l'animazione) sono caricate; le altre restano spente
  epoche.forEach((e, k) => {
    if (Math.abs(k - i) <= 1) aggiungiEpoca(map, e);
    if (map.getLayer(idEp(e))) map.setPaintProperty(idEp(e), 'raster-opacity', e.id === id ? 1 : 0);
  });
}

function mostraSopra(map: MLMap, s: Sovrapposizione | null): void {
  if (map.getLayer(ID_SOPRA)) map.removeLayer(ID_SOPRA);
  if (map.getSource(ID_SOPRA)) map.removeSource(ID_SOPRA);
  if (!s) return;
  const vett = s.tipo === 'vettoriale';
  map.addSource(ID_SOPRA, {
    type: vett ? 'vector' : 'raster',
    url: `pmtiles://${urlDati(s.sorgente)}`,
    ...(vett ? {} : { tileSize: 512 }),
  });
  let spec: LayerSpecification;
  if (vett) {
    const [sl = 'dati', prop = 'classe'] = (s.codifica ?? '').split(':');
    const coppie = s.legenda.flatMap((l) => (l.valore ? [l.valore, l.colore] : []));
    spec = {
      id: ID_SOPRA,
      type: 'fill',
      source: ID_SOPRA,
      'source-layer': sl,
      paint: {
        'fill-color': ['match', ['get', prop], ...coppie, 'rgba(0,0,0,0)'] as unknown as string,
        'fill-opacity': 0.92,
        'fill-antialias': false,
      },
    };
  } else {
    spec = {
      id: ID_SOPRA,
      type: 'raster',
      source: ID_SOPRA,
      paint: { 'raster-opacity': 0.95, 'raster-resampling': 'nearest', 'raster-fade-duration': 0 },
    };
  }
  map.addLayer(spec, map.getLayer('confine-comune') ? 'confine-comune' : PRIMO_SUPERIORE);
}

function creaMappa(
  container: HTMLElement,
  basemap: string | null,
  confine: string | null,
  b: Riquadro,
) {
  predisponiMapLibre();
  const map = new MapLibreMap({
    container,
    style: stileBase(
      basemap ? urlDati(basemap) : null,
      `${window.location.origin}/glyphs/{fontstack}/{range}.pbf`,
    ),
    bounds: b,
    fitBoundsOptions: { padding: 20 },
    minZoom: 9,
    maxZoom: 16.5,
    maxBounds: [
      [11.6, 45.0],
      [13.0, 45.8],
    ],
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    fadeDuration: 0,
  });
  map.touchZoomRotate.disableRotation();
  map.once('load', () => {
    if (confine) {
      map.addSource('confine', { type: 'geojson', data: urlDati(confine) });
      map.addLayer({
        id: 'confine-comune',
        type: 'line',
        source: 'confine',
        paint: {
          'line-color': '#e9f1ee',
          'line-opacity': 0.5,
          'line-width': 1,
          'line-dasharray': [3, 2],
        },
      });
    }
    for (const l of layerSuperiori(!!basemap)) map.addLayer(l);
  });
  return map;
}

export default function Territorio({
  epoche,
  sovrapposizioni,
  tappe,
  basemap,
  confine,
  comune,
}: Props) {
  // stato iniziale dall'indirizzo (condivisibile); il componente gira solo nel browser
  const [stato, setStato] = useState<Stato>(() => {
    const base: Stato = {
      prima: epoche[0]?.id ?? '',
      dopo: epoche[epoche.length - 1]?.id ?? '',
      sopra: null,
      tappa: null,
    };
    const h = leggiHash(epoche, sovrapposizioni, tappe);
    const t = tappe.find((x) => x.id === h.tappa);
    return {
      ...base,
      ...(t ? { prima: t.prima, dopo: t.dopo, sopra: t.sovrapposizione ?? null } : {}),
      ...h,
    };
  });
  const [div, setDiv] = useState(0.5);
  const [webgl] = useState<boolean>(() => webglDisponibile());
  const [inRiproduzione, setInRiproduzione] = useState(false);
  const contA = useRef<HTMLDivElement>(null);
  const contB = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const mappe = useRef<{ a: MLMap; b: MLMap; pronte: Promise<void> } | null>(null);
  const semplice = useRef<MappaSemplice | null>(null);
  const area = useRef<HTMLDivElement>(null);

  const ep = useCallback((id: string) => epoche.find((e) => e.id === id), [epoche]);
  const prima = ep(stato.prima);
  const dopo = ep(stato.dopo);
  const sopra = sovrapposizioni.find((s) => s.id === stato.sopra) ?? null;
  const tappa = tappe.find((t) => t.id === stato.tappa) ?? null;
  const iTappa = tappa ? tappe.indexOf(tappa) : -1;

  useEffect(() => {
    const p = new URLSearchParams();
    const v = new URLSearchParams(window.location.hash.slice(1)).get('v');
    if (v && !stato.tappa) p.set('v', v);
    p.set('p', stato.prima);
    p.set('d', stato.dopo);
    if (stato.sopra) p.set('s', stato.sopra);
    if (stato.tappa) p.set('t', stato.tappa);
    history.replaceState(null, '', `#${p.toString()}`);
  }, [stato]);

  // vista iniziale dall'indirizzo: v=lng,lat,zoom (per i collegamenti dalle schede)
  const vistaIniziale = useMemo<Riquadro | null>(() => {
    if (typeof window === 'undefined') return null;
    const v = new URLSearchParams(window.location.hash.slice(1)).get('v');
    const [lng, lat, z] = (v ?? '').split(',').map(Number);
    if (
      lng === undefined ||
      lat === undefined ||
      z === undefined ||
      [lng, lat, z].some((x) => !Number.isFinite(x))
    )
      return null;
    // riquadro equivalente a quello zoom su uno schermo di ~1200 px
    const mezzo = (1200 / 512) * (360 / 2 ** z) * 0.5;
    const mezzoLat = mezzo * Math.cos((lat * Math.PI) / 180) * 0.6;
    return [lng - mezzo, lat - mezzoLat, lng + mezzo, lat + mezzoLat];
  }, []);

  // creazione delle mappe
  useEffect(() => {
    if (webgl !== true || !contA.current || !contB.current) return;
    const iniziale = vistaIniziale ?? comune;
    const a = creaMappa(contA.current, basemap, confine, iniziale);
    const b = creaMappa(contB.current, basemap, confine, iniziale);
    const stop = sincronizza(a, b);
    const pronte = Promise.all([
      new Promise<void>((r) => a.once('load', () => r())),
      new Promise<void>((r) => b.once('load', () => r())),
    ]).then(() => undefined);
    mappe.current = { a, b, pronte };
    return () => {
      stop();
      a.remove();
      b.remove();
      mappe.current = null;
    };
  }, [webgl, basemap, confine, comune, vistaIniziale]);

  useEffect(() => {
    if (webgl !== false || !tela.current) return;
    const m = new MappaSemplice(tela.current);
    m.inquadra(vistaIniziale ?? comune, false);
    semplice.current = m;
    return () => {
      m.distruggi();
      semplice.current = null;
    };
  }, [webgl, comune, vistaIniziale]);

  // epoche e sovrapposizione
  useEffect(() => {
    const m = mappe.current;
    if (m) {
      void m.pronte.then(() => {
        mostraEpoca(m.a, epoche, stato.prima);
        mostraEpoca(m.b, epoche, stato.dopo);
      });
    }
    const s = semplice.current;
    if (s && prima && dopo) {
      const strato = (e: Epoca): StratoSemplice => ({
        url: urlDati(e.sorgente),
        minzoom: e.minzoom,
        maxzoom: e.maxzoom,
        bounds: e.bounds,
      });
      const destra = [strato(dopo)];
      if (sopra && sopra.tipo === 'raster') {
        destra.push({
          url: urlDati(sopra.sorgente),
          minzoom: 9,
          maxzoom: sopra.maxzoom,
          bounds: dopo.bounds,
          opacita: 0.95,
        });
      }
      s.imposta([strato(prima)], destra, div);
    }
  }, [stato.prima, stato.dopo, epoche, prima, dopo, sopra, div, webgl]);

  useEffect(() => {
    const m = mappe.current;
    if (!m) return;
    void m.pronte.then(() => mostraSopra(m.b, sopra));
  }, [sopra, webgl]);

  // inquadratura della tappa
  useEffect(() => {
    const r = tappa?.riquadro ?? null;
    if (!r) return;
    const m = mappe.current;
    if (m)
      void m.pronte.then(() =>
        m.a.fitBounds(r, { padding: 40, duration: ridotto() ? 0 : 1800, essential: false }),
      );
    semplice.current?.inquadra(r, !ridotto());
  }, [tappa, webgl]);

  // riproduzione: la data di destra avanza un anno disponibile alla volta, con tagli netti
  useEffect(() => {
    if (!inRiproduzione) return;
    const t = window.setInterval(() => {
      setStato((s) => {
        const i = epoche.findIndex((e) => e.id === s.dopo);
        const prossima = epoche[i + 1];
        if (!prossima) {
          setInRiproduzione(false);
          return s;
        }
        return { ...s, dopo: prossima.id, tappa: null };
      });
    }, 1500);
    return () => window.clearInterval(t);
  }, [inRiproduzione, epoche]);

  const riproduci = () => {
    if (inRiproduzione) {
      setInRiproduzione(false);
      return;
    }
    const ip = epoche.findIndex((e) => e.id === stato.prima);
    const succ = epoche[ip + 1];
    if (!succ) return;
    setStato((s) => ({ ...s, dopo: succ.id, tappa: null }));
    setInRiproduzione(true);
  };

  const scegliAnno = (id: string) => {
    const i = epoche.findIndex((e) => e.id === id);
    const ip = epoche.findIndex((e) => e.id === stato.prima);
    const id_ = epoche.findIndex((e) => e.id === stato.dopo);
    setInRiproduzione(false);
    if (i < ip || (i < id_ && i - ip <= id_ - i))
      setStato((s) => ({ ...s, prima: id, tappa: null }));
    else if (i > ip) setStato((s) => ({ ...s, dopo: id, tappa: null }));
  };

  const vaiTappa = (t: Tappa | undefined) => {
    if (!t) return;
    setInRiproduzione(false);
    setStato({ prima: t.prima, dopo: t.dopo, sopra: t.sovrapposizione ?? null, tappa: t.id });
  };

  // linea di divisione: puntatore e tastiera
  const trascina = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const r = area.current?.getBoundingClientRect();
    if (!r) return;
    const muovi = (ev: PointerEvent) =>
      setDiv(Math.min(0.97, Math.max(0.03, (ev.clientX - r.left) / r.width)));
    const fine = () => {
      el.removeEventListener('pointermove', muovi);
      el.removeEventListener('pointerup', fine);
      el.removeEventListener('pointercancel', fine);
    };
    el.addEventListener('pointermove', muovi);
    el.addEventListener('pointerup', fine);
    el.addEventListener('pointercancel', fine);
  };
  const tasti = (e: React.KeyboardEvent) => {
    const passi: Record<string, number> = {
      ArrowLeft: -0.05,
      ArrowRight: 0.05,
      PageDown: -0.2,
      PageUp: 0.2,
    };
    if (e.key in passi) {
      e.preventDefault();
      setDiv((d) => Math.min(0.97, Math.max(0.03, d + (passi[e.key] ?? 0))));
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setDiv(e.key === 'Home' ? 0.03 : 0.97);
    }
  };

  const zoom = (d: number) => {
    const m = mappe.current;
    if (m) m.a.zoomTo(m.a.getZoom() + d, { duration: ridotto() ? 0 : 300 });
    semplice.current?.zoom(d);
  };

  const ip = epoche.findIndex((e) => e.id === stato.prima);
  const id_ = epoche.findIndex((e) => e.id === stato.dopo);

  return (
    <div className="tt">
      <div className="tt__area" ref={area}>
        {webgl === false ? (
          <canvas
            ref={tela}
            className="tt__tela"
            aria-label="Mappa del territorio, versione semplificata"
          />
        ) : (
          <>
            <div ref={contA} className="tt__mappa" aria-hidden="true" />
            <div
              ref={contB}
              className="tt__mappa"
              aria-hidden="true"
              style={{ clipPath: `inset(0 0 0 ${div * 100}%)` }}
            />
          </>
        )}
        <div
          className="tt__linea"
          style={{ left: `${div * 100}%` }}
          onPointerDown={trascina}
          onKeyDown={tasti}
          role="slider"
          tabIndex={0}
          aria-label={`Linea tra ${prima?.etichetta ?? ''} e ${dopo?.etichetta ?? ''}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(div * 100)}
          aria-valuetext={`${Math.round(div * 100)}% a sinistra mostra il ${prima?.etichetta ?? ''}`}
        >
          <span className="tt__maniglia" aria-hidden="true" />
        </div>

        {prima && (
          <p className="tt__data tt__data--prima">
            <span className="tt__anno">{prima.etichetta}</span>
            <span className="tt__fonte">{prima.descrizione}</span>
          </p>
        )}
        {dopo && (
          <p className="tt__data tt__data--dopo">
            <span className="tt__anno">{dopo.etichetta}</span>
            <span className="tt__fonte">{dopo.descrizione}</span>
          </p>
        )}

        <div className="tt__zoom">
          <button type="button" onClick={() => zoom(1)} aria-label="Avvicina">
            +
          </button>
          <button type="button" onClick={() => zoom(-1)} aria-label="Allontana">
            −
          </button>
        </div>
        {webgl === false && (
          <p className="tt__avviso">
            Versione semplificata: il browser non usa WebGL. Immagini e cambiamenti raster sono
            completi; mancano i nomi dei luoghi e la copertura del suolo.
          </p>
        )}
      </div>

      <aside className="tt__laterale" aria-label="Percorso guidato e cambiamenti">
        <section className="tt__scheda" aria-live="polite">
          {tappa ? (
            <>
              <p className="tt__conta">
                Tappa {iTappa + 1} di {tappe.length} · {tappa.zona}
              </p>
              <h2>{tappa.titolo}</h2>
              <p>{tappa.testo}</p>
              <p className="tt__fonti">Fonti: {tappa.fonti.join('; ')}.</p>
            </>
          ) : (
            <>
              <h2>Il territorio che cambia</h2>
              <p>
                A sinistra il territorio com’era, a destra com’è: trascina la linea, avvicinati,
                scegli due date in basso. Oppure segui il percorso, una trasformazione alla volta.
              </p>
            </>
          )}
          <div className="tt__nav">
            <button
              type="button"
              onClick={() => vaiTappa(tappe[iTappa - 1])}
              disabled={iTappa <= 0}
            >
              Precedente
            </button>
            <button
              type="button"
              className="tt__avanti"
              onClick={() => vaiTappa(tappe[iTappa + 1])}
              disabled={iTappa >= tappe.length - 1}
            >
              {iTappa < 0 ? 'Inizia il percorso' : 'Tappa successiva'}
            </button>
          </div>
        </section>
        <fieldset className="tt__cambiamenti">
          <legend>Evidenzia sulla destra</legend>
          <label>
            <input
              type="radio"
              name="sopra"
              checked={!stato.sopra}
              onChange={() => setStato((s) => ({ ...s, sopra: null }))}
            />
            <span>Nulla</span>
          </label>
          {sovrapposizioni.map((s) => (
            <label
              key={s.id}
              className={webgl === false && s.tipo === 'vettoriale' ? 'tt__off' : undefined}
            >
              <input
                type="radio"
                name="sopra"
                checked={stato.sopra === s.id}
                disabled={webgl === false && s.tipo === 'vettoriale'}
                onChange={() => setStato((st) => ({ ...st, sopra: s.id }))}
              />
              <span>
                {s.titolo} <small>{`${s.da}–${s.a}`}</small>
              </span>
            </label>
          ))}
        </fieldset>
        {sopra && (
          <div className="tt__legenda">
            <ul>
              {sopra.legenda.map((l) => (
                <li key={l.etichetta}>
                  <i style={{ background: l.colore }} aria-hidden="true" />
                  {l.etichetta}
                </li>
              ))}
            </ul>
            <p>
              {sopra.indicatore}, {sopra.da}–{sopra.a}, {sopra.risoluzione}. {sopra.nota} Fonte:{' '}
              {sopra.fonte}.
            </p>
          </div>
        )}
      </aside>

      <div className="tt__comandi">
        <div className="tt__tempo">
          <button
            type="button"
            className="tt__play"
            onClick={riproduci}
            aria-pressed={inRiproduzione}
            aria-label={inRiproduzione ? 'Ferma' : 'Riproduci le date a destra'}
          >
            <span aria-hidden="true">{inRiproduzione ? '❚❚' : '▶'}</span>
          </button>
          <ol className="tt__linea-tempo" aria-label="Date disponibili">
            {epoche.map((e, i) => {
              const ruolo = i === ip ? 'prima' : i === id_ ? 'dopo' : null;
              const salto = i > 0 && e.anno - (epoche[i - 1]?.anno ?? e.anno) > 20;
              return (
                <li key={e.id} className={salto ? 'tt__salto' : undefined}>
                  <button
                    type="button"
                    className={ruolo ? `tt__tacca tt__tacca--${ruolo}` : 'tt__tacca'}
                    aria-pressed={!!ruolo}
                    aria-label={`${e.etichetta}, ${e.tipo === 'carta' ? 'carta topografica' : 'satellite'}${
                      ruolo === 'prima' ? ', a sinistra' : ruolo === 'dopo' ? ', a destra' : ''
                    }`}
                    onClick={() => scegliAnno(e.id)}
                  >
                    {e.etichetta}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
