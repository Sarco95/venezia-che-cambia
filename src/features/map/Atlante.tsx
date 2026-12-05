/**
 * L'atlante: mappa a schermo intero, righello del tempo, cartiglio, confronto prima/dopo.
 * Un solo store di stato; le istanze MapLibre non vengono mai ricreate al cambio di anno.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Fonte, Layer } from '../../lib/validation/manifest';
import { ControlloreMappa, sincronizza, webglDisponibile } from './controller';
import {
  createStore,
  leggiHash,
  scriviHash,
  VISTA_INIZIALE,
  annoValido,
  type StatoAtlante,
} from './state';
import { preferisceMovimentoRidotto, useStato } from './useStore';
import { Cartiglio, Graduazioni, Legenda, PannelloLivelli } from './Pannelli';
import Righello from '../timeline/Righello';
import Tendina from '../comparison/Tendina';
import PannelloCambiamenti, {
  sceltaPredefinita,
  variazioniResidenti,
  type SceltaCambiamento,
} from '../analytics/PannelloCambiamenti';
import type { ProdottoCambiamento, SeriePopolazioneQuartiere } from '../analytics/tipi';
import PannelloEsporta from '../export/PannelloEsporta';
import PannelloArea from '../area/PannelloArea';
import Ricerca, { type VoceIndice } from '../search/Ricerca';
import 'maplibre-gl/dist/maplibre-gl.css';
import './atlante.css';

export interface PropsAtlante {
  layers: Layer[];
  fonti: Fonte[];
  basemap: string | null;
  territori: string | null;
  attribuzioneBase: string | null;
  layerIniziale?: string;
  /** prodotti della modalità «Che cosa è cambiato?» (vuoto se non pubblicati) */
  cambiamenti?: ProdottoCambiamento[];
  quartieri?: SeriePopolazioneQuartiere[];
  nomiTerritori?: Record<string, string>;
  indiceRicerca?: VoceIndice[];
  /** griglia GHSL per «Misura un'area» (assente: funzione non offerta) */
  grigliaGhsl?: string | null;
}

export default function Atlante({
  layers,
  fonti,
  basemap,
  territori,
  attribuzioneBase,
  layerIniziale,
  cambiamenti = [],
  quartieri = [],
  nomiTerritori = {},
  indiceRicerca = [],
  grigliaGhsl = null,
}: PropsAtlante) {
  const [webgl] = useState(() => webglDisponibile());
  const ridotto = useMemo(() => preferisceMovimentoRidotto(), []);
  const store = useMemo(() => {
    const primo = layers.find((l) => l.id === layerIniziale) ?? layers[0];
    const anni = primo?.istanti.map((i) => i.anno) ?? [];
    const predefinito: StatoAtlante = {
      layerId: primo?.id ?? '',
      anno: anni[0] ?? 0,
      annoB: anni[anni.length - 1] ?? 0,
      modalita: 'esplora',
      tipoConfronto: 'tendina',
      vista: VISTA_INIZIALE,
      territorio: null,
      cambio: null,
    };
    return createStore(leggiHash(window.location.hash, layers, predefinito));
  }, [layers, layerIniziale]);

  const stato = useStato(store, (s) => s);
  const layer = layers.find((l) => l.id === stato.layerId) ?? layers[0];

  const contA = useRef<HTMLDivElement>(null);
  const contB = useRef<HTMLDivElement>(null);
  const ctrlA = useRef<ControlloreMappa | null>(null);
  const ctrlB = useRef<ControlloreMappa | null>(null);
  const [mapA, setMapA] = useState<ControlloreMappa | null>(null);
  const [mapB, setMapB] = useState<ControlloreMappa | null>(null);
  const [pannello, setPannello] = useState(
    // arrivando nella modalità «Che cosa è cambiato?» da un link, il pannello con le quantità è aperto
    () =>
      /(^|[#&])m=cambiamenti(&|$)/.test(window.location.hash) &&
      window.matchMedia('(min-width: 48rem)').matches,
  );
  const [copiato, setCopiato] = useState(false);
  const [erroreMappa, setErroreMappa] = useState<string | null>(null);

  // mappa principale: creata una sola volta
  useEffect(() => {
    if (!webgl || !contA.current) return;
    const c = new ControlloreMappa({
      container: contA.current,
      basemap,
      territori,
      vista: store.get().vista,
      ridotto,
    });
    ctrlA.current = c;
    setMapA(c);
    const salva = () => store.set({ vista: c.vista() });
    c.map.on('moveend', salva);
    c.map.on('error', (e) => {
      const msg = e.error?.message ?? '';
      // tile mancanti ai margini dell'area coperta: non sono errori per l'utente
      if (/404|Failed to fetch|AbortError/i.test(msg)) return;
      setErroreMappa('Una parte dei dati cartografici non è stata caricata. Riprova più tardi.');
    });
    return () => {
      c.distruggi();
      ctrlA.current = null;
    };
  }, [webgl, basemap, territori, ridotto, store]);

  // seconda mappa: esiste solo in modalità confronto
  const confronto = stato.modalita === 'confronto' && layer?.confronto_pixel;
  useEffect(() => {
    if (!webgl || !confronto || !contB.current || !ctrlA.current) return;
    const c = new ControlloreMappa({
      container: contB.current,
      basemap,
      territori,
      vista: ctrlA.current.vista(),
      ridotto,
    });
    ctrlB.current = c;
    setMapB(c);
    const annulla = sincronizza(ctrlA.current.map, c.map);
    return () => {
      annulla();
      c.distruggi();
      ctrlB.current = null;
      setMapB(null);
    };
  }, [webgl, confronto, basemap, territori, ridotto]);

  // un territorio nell'URL (es. dalle schede «Vedi sulla mappa») viene inquadrato all'apertura
  useEffect(() => {
    const t = store.get().territorio;
    if (mapA && t) mapA.inquadra(t, false);
    // solo all'apertura della mappa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapA]);

  // modalità «Che cosa è cambiato?»: scelta valida (dall'URL o predefinita)
  const inCambiamenti =
    stato.modalita === 'cambiamenti' && (cambiamenti.length > 0 || quartieri.length > 0);
  const scelta: SceltaCambiamento = useMemo(() => {
    const id = stato.cambio;
    if (id && cambiamenti.some((c) => c.id === id)) {
      return { tema: cambiamenti.find((c) => c.id === id)?.tema ?? 'edificato', id };
    }
    if (id && /^residenti-\d{4}-\d{4}$/.test(id) && quartieri.length)
      return { tema: 'residenti', id };
    return sceltaPredefinita(cambiamenti);
  }, [stato.cambio, cambiamenti, quartieri]);
  const territorioCambio =
    stato.territorio && (stato.territorio === 'comune' || /^m\d$/.test(stato.territorio))
      ? stato.territorio
      : 'comune';

  // il layer e l'anno guidano le mappe (fuori dalla modalità «Che cosa è cambiato?»)
  useEffect(() => {
    if (!layer || inCambiamenti) return;
    ctrlA.current?.impostaLayer(layer, stato.anno);
  }, [layer, stato.anno, mapA, inCambiamenti]);
  useEffect(() => {
    const c = ctrlA.current;
    if (!c) return;
    if (!inCambiamenti) {
      c.mostraCambiamento(null);
      c.mostraVariazioneQuartieri(null);
      return;
    }
    c.svuota();
    if (scelta.tema === 'residenti') {
      c.mostraCambiamento(null);
      const [, da, a] = scelta.id.split('-').map(Number);
      const val: Record<string, number | null> = {};
      for (const r of variazioniResidenti(quartieri, da ?? 0, a ?? 0)) val[r.id] = r.pct;
      c.mostraVariazioneQuartieri(val);
    } else {
      c.mostraVariazioneQuartieri(null);
      c.mostraCambiamento(cambiamenti.find((x) => x.id === scelta.id) ?? null);
    }
  }, [inCambiamenti, scelta, mapA, cambiamenti, quartieri]);
  useEffect(() => {
    if (!layer || !confronto) return;
    ctrlB.current?.impostaLayer(layer, stato.annoB);
  }, [layer, stato.annoB, confronto, mapB]);

  // «Misura un'area»: vertici aggiunti toccando la mappa
  const inArea = stato.modalita === 'area' && !!grigliaGhsl;
  const [punti, setPunti] = useState<[number, number][]>([]);
  const [chiusa, setChiusa] = useState(false);
  const chiusaRif = useRef(false);
  useEffect(() => {
    chiusaRif.current = chiusa;
  }, [chiusa]);
  useEffect(() => {
    const c = ctrlA.current;
    if (!c || !inArea) return;
    const clic = (e: { lngLat: { lng: number; lat: number } }) => {
      if (!chiusaRif.current) setPunti((pp) => [...pp, [e.lngLat.lng, e.lngLat.lat]]);
    };
    c.map.on('click', clic);
    // tocchi ravvicinati sono vertici, non uno zoom
    c.map.doubleClickZoom.disable();
    c.map.getCanvas().style.cursor = 'crosshair';
    return () => {
      c.map.off('click', clic);
      c.map.doubleClickZoom.enable();
      c.map.getCanvas().style.cursor = '';
      void c.mostraArea([], false);
    };
  }, [inArea, mapA]);
  useEffect(() => {
    if (inArea) void ctrlA.current?.mostraArea(punti, chiusa);
  }, [inArea, punti, chiusa, mapA]);

  // l'URL riflette sempre la vista corrente (senza aggiungere voci alla cronologia)
  useEffect(() => {
    const id = window.setTimeout(() => history.replaceState(null, '', scriviHash(stato)), 250);
    return () => window.clearTimeout(id);
  }, [stato]);

  // ridimensionamento quando cambia la disposizione (confronto affiancato)
  useEffect(() => {
    requestAnimationFrame(() => {
      ctrlA.current?.map.resize();
      ctrlB.current?.map.resize();
    });
  }, [stato.modalita, stato.tipoConfronto, pannello]);

  // ritaglio della mappa «dopo» per la tendina; azzerato quando si passa all'affiancato
  const ritaglia = useCallback((pos: number) => {
    const el = contB.current;
    if (el) el.style.clipPath = `inset(0 0 0 ${pos}%)`;
  }, []);
  useEffect(() => {
    const el = contB.current;
    if (el && stato.tipoConfronto === 'affiancato') el.style.clipPath = '';
  }, [stato.tipoConfronto, mapB]);

  const scegliLayer = useCallback(
    (id: string) => {
      const l = layers.find((x) => x.id === id);
      if (!l) return;
      const anni = l.istanti.map((i) => i.anno);
      store.set({
        layerId: id,
        anno: annoValido(l, store.get().anno),
        annoB: anni[anni.length - 1] ?? 0,
        modalita:
          l.confronto_pixel || store.get().modalita !== 'confronto'
            ? store.get().modalita
            : 'esplora',
      });
    },
    [layers, store],
  );

  const condividi = async () => {
    const url = window.location.origin + window.location.pathname + scriviHash(store.get());
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Venezia che cambia', url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopiato(true);
        window.setTimeout(() => setCopiato(false), 2500);
      }
    } catch {
      /* condivisione annullata dall'utente */
    }
  };

  const schermoIntero = () => {
    const el = document.querySelector('.atlante');
    if (!document.fullscreenElement) el?.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  if (!webgl) {
    return (
      <div className="atlante-senza-webgl">
        <h2>La mappa richiede WebGL</h2>
        <p>
          Il browser in uso non supporta WebGL, necessario per la mappa interattiva. Tutti i dati
          restano consultabili in forma di tabelle nelle pagine dei{' '}
          <a href="/territori/">territori</a> e in <a href="/metodologia/">Dati e metodologia</a>,
          da cui si possono anche scaricare.
        </p>
      </div>
    );
  }

  if (!layer) return null;
  const istante = layer.istanti.find((i) => i.anno === stato.anno) ?? layer.istanti[0];
  const istanteB =
    layer.istanti.find((i) => i.anno === stato.annoB) ?? layer.istanti[layer.istanti.length - 1];
  const affiancato = confronto && stato.tipoConfronto === 'affiancato';

  return (
    <div
      className={`atlante${pannello ? ' atlante--pannello' : ''}${affiancato ? ' atlante--affiancato' : ''}`}
    >
      <aside className="atlante__margine" id="pannello-livelli" aria-label="Livelli e modalità">
        {indiceRicerca.length > 0 && (
          <Ricerca
            indice={indiceRicerca}
            onScegli={(v) => {
              store.set({ territorio: v.id });
              mapA?.inquadra(v.id);
              if (!window.matchMedia('(min-width: 48rem)').matches) setPannello(false);
            }}
          />
        )}
        <PannelloLivelli layers={layers} attivo={layer.id} onScegli={scegliLayer} />
        <fieldset className="modalita">
          <legend>Modalità</legend>
          <label>
            <input
              type="radio"
              name="modalita"
              checked={stato.modalita === 'esplora'}
              onChange={() => store.set({ modalita: 'esplora' })}
            />
            Viaggia nel tempo
          </label>
          <label className={layer.confronto_pixel ? '' : 'disattivo'}>
            <input
              type="radio"
              name="modalita"
              disabled={!layer.confronto_pixel}
              checked={stato.modalita === 'confronto'}
              onChange={() => store.set({ modalita: 'confronto' })}
            />
            Prima e dopo
            {!layer.confronto_pixel && (
              <span className="nota">
                {' '}
                — non disponibile: le immagini non sono georeferenziate con precisione sufficiente
              </span>
            )}
          </label>
          {(cambiamenti.length > 0 || quartieri.length > 0) && (
            <label>
              <input
                type="radio"
                name="modalita"
                checked={stato.modalita === 'cambiamenti'}
                onChange={() => store.set({ modalita: 'cambiamenti' })}
              />
              Che cosa è cambiato?
            </label>
          )}
          {grigliaGhsl && (
            <label>
              <input
                type="radio"
                name="modalita"
                checked={stato.modalita === 'area'}
                onChange={() => store.set({ modalita: 'area' })}
              />
              Misura un'area
            </label>
          )}
        </fieldset>
        {inArea && grigliaGhsl && (
          <PannelloArea
            urlGriglia={new URL(`/data/${grigliaGhsl}`, window.location.origin).href}
            punti={punti}
            chiusa={chiusa}
            onChiudi={() => setChiusa(true)}
            onAnnullaUltimo={() => setPunti((pp) => pp.slice(0, -1))}
            onRicomincia={() => {
              setPunti([]);
              setChiusa(false);
            }}
          />
        )}
        {inCambiamenti && (
          <PannelloCambiamenti
            prodotti={cambiamenti}
            quartieri={quartieri}
            nomiTerritori={nomiTerritori}
            scelta={scelta}
            onScelta={(x) => store.set({ cambio: x.id })}
            territorio={territorioCambio}
            onTerritorio={(t) => store.set({ territorio: t })}
          />
        )}
        {stato.modalita === 'confronto' && layer.confronto_pixel && (
          <fieldset className="modalita">
            <legend>Confronto</legend>
            <label className="campo">
              <span>Prima</span>
              <select
                value={stato.anno}
                onChange={(e) => store.set({ anno: Number(e.target.value) })}
              >
                {layer.istanti.map((i) => (
                  <option key={i.anno} value={i.anno}>
                    {i.etichetta ?? i.anno}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Dopo</span>
              <select
                value={stato.annoB}
                onChange={(e) => store.set({ annoB: Number(e.target.value) })}
              >
                {layer.istanti.map((i) => (
                  <option key={i.anno} value={i.anno}>
                    {i.etichetta ?? i.anno}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="radio"
                name="tipo"
                checked={stato.tipoConfronto === 'tendina'}
                onChange={() => store.set({ tipoConfronto: 'tendina' })}
              />
              Tendina
            </label>
            <label>
              <input
                type="radio"
                name="tipo"
                checked={stato.tipoConfronto === 'affiancato'}
                onChange={() => store.set({ tipoConfronto: 'affiancato' })}
              />
              Affiancato
            </label>
          </fieldset>
        )}
        {stato.modalita === 'esplora' && (
          <PannelloEsporta
            key={layer.id}
            layer={layer}
            anno={stato.anno}
            vista={() => mapA?.vista() ?? null}
            latoVista={() => {
              const el = contA.current;
              return el ? Math.min(el.clientWidth, el.clientHeight) : 800;
            }}
            basemap={basemap}
            territori={territori}
            attribuzioneBase={attribuzioneBase}
          />
        )}
        <p className="atlante__descrizione">{layer.descrizione}</p>
      </aside>

      <div className="atlante__foglio">
        <Graduazioni map={mapA?.map ?? null} />
        <div className="atlante__mappe">
          <div
            ref={contA}
            className="atlante__mappa"
            role="region"
            aria-label={`Mappa: ${layer.titolo}, ${istante?.etichetta ?? stato.anno}`}
          />
          {confronto && (
            <div
              ref={contB}
              className={`atlante__mappa atlante__mappa--b${affiancato ? '' : ' atlante__mappa--sovrapposta'}`}
              role="region"
              aria-label={`Mappa di confronto: ${istanteB?.etichetta ?? stato.annoB}`}
            />
          )}
          {confronto && !affiancato && mapB && (
            <Tendina
              onCambia={ritaglia}
              etichettaA={String(istante?.etichetta ?? stato.anno)}
              etichettaB={String(istanteB?.etichetta ?? stato.annoB)}
            />
          )}
          {confronto && (
            <div className="etichette-confronto num" aria-hidden="true">
              <span>{istante?.etichetta ?? stato.anno}</span>
              <span>{istanteB?.etichetta ?? stato.annoB}</span>
            </div>
          )}
        </div>

        <div className="atlante__comandi" role="toolbar" aria-label="Comandi della mappa">
          <button
            type="button"
            className="tasto tasto--icona"
            onClick={() => setPannello((p) => !p)}
            aria-expanded={pannello}
            aria-controls="pannello-livelli"
          >
            Livelli
          </button>
          <button
            type="button"
            className="tasto tasto--icona tasto--solo-ampio"
            aria-label="Ingrandisci"
            onClick={() => mapA?.map.zoomIn()}
          >
            +
          </button>
          <button
            type="button"
            className="tasto tasto--icona tasto--solo-ampio"
            aria-label="Riduci"
            onClick={() => mapA?.map.zoomOut()}
          >
            −
          </button>
          <button
            type="button"
            className="tasto tasto--icona tasto--solo-ampio"
            aria-label="Orienta a nord"
            onClick={() => mapA?.map.resetNorth()}
          >
            N
          </button>
          <button
            type="button"
            className="tasto tasto--icona tasto--solo-ampio"
            onClick={() => mapA?.vaiA(VISTA_INIZIALE)}
          >
            Vista iniziale
          </button>
          {document.fullscreenEnabled && (
            <button
              type="button"
              className="tasto tasto--icona tasto--solo-ampio"
              onClick={schermoIntero}
            >
              Schermo intero
            </button>
          )}
          <button type="button" className="tasto tasto--icona" onClick={condividi}>
            {copiato ? 'Collegamento copiato' : 'Condividi questa vista'}
          </button>
        </div>

        {istante && !inCambiamenti && (
          <Cartiglio
            layer={layer}
            istante={istante}
            istanteB={confronto ? istanteB : undefined}
            fonti={fonti}
          />
        )}
        <div className="atlante__legenda" hidden={inCambiamenti}>
          <Legenda legenda={layer.legenda} />
          <p className="atlante__attribuzione">
            {layer.attribuzione}
            {attribuzioneBase ? ` · Base: ${attribuzioneBase}` : ''}
          </p>
        </div>
        {erroreMappa && (
          <p className="atlante__errore" role="status">
            {erroreMappa}
          </p>
        )}
      </div>

      <div className="atlante__tempo">
        {inCambiamenti ? (
          <p className="atlante__confronto-nota">
            {scelta.tema === 'residenti'
              ? `Variazione dei residenti per quartiere, ${scelta.id.split('-').slice(1).join('–')}.`
              : (() => {
                  const p = cambiamenti.find((c) => c.id === scelta.id);
                  return p
                    ? `Che cosa è cambiato tra ${p.da} e ${p.a}: si colora solo ciò che cambia.`
                    : '';
                })()}{' '}
            Le quantità sono nel pannello «Livelli».
          </p>
        ) : confronto ? (
          <p className="atlante__confronto-nota">
            Confronto tra <strong className="num">{istante?.etichetta ?? stato.anno}</strong> e{' '}
            <strong className="num">{istanteB?.etichetta ?? stato.annoB}</strong>. Trascina il
            cursore sulla mappa o usa le frecce della tastiera.
          </p>
        ) : (
          <Righello
            key={layer.id}
            istanti={layer.istanti}
            anno={stato.anno}
            onAnno={(a) => store.set({ anno: a })}
            ridotto={ridotto}
            etichetta={`Anno del livello ${layer.titolo}`}
          />
        )}
        <p className="atlante__attribuzione atlante__attribuzione--stretto">
          {layer.attribuzione}
          {attribuzioneBase ? ` · Base: ${attribuzioneBase}` : ''}
        </p>
      </div>
    </div>
  );
}
