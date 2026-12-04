/** Cartiglio, legenda, graduazioni e pannello dei livelli dell'atlante. */
import { useEffect, useState } from 'react';
import type { Map as MLMap } from 'maplibre-gl';
import type { Fonte, Istante, Layer, Legenda as TLegenda } from '../../lib/validation/manifest';
import { formatMetri } from '../../lib/format/numeri';

function dataEstesa(iso: string): string {
  const [a, m, g] = iso.split('-').map(Number);
  if (!a || !m || !g) return iso;
  return new Date(Date.UTC(a, m - 1, g)).toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const NATURA: Record<Istante['natura'], { testo: string; spiegazione: string }> = {
  osservazione: { testo: 'Dato osservato', spiegazione: 'Ricavato da rilevazioni di quell’anno.' },
  interpolazione: {
    testo: 'Dato interpolato',
    spiegazione:
      'Stimato dalla fonte tra due rilevazioni effettive: non è una misura di quell’anno.',
  },
  stima: {
    testo: 'Stima modellistica',
    spiegazione: 'Prodotto da un modello statistico della fonte.',
  },
  proiezione: {
    testo: 'Proiezione',
    spiegazione: 'Scenario futuro calcolato dalla fonte, non un’osservazione.',
  },
  documento: {
    testo: 'Documento storico',
    spiegazione: 'Immagine d’archivio, non confrontabile pixel per pixel.',
  },
};

export function Cartiglio({
  layer,
  istante,
  istanteB,
  fonti,
}: {
  layer: Layer;
  istante: Istante;
  /** in modalità confronto: l'istante mostrato a destra */
  istanteB?: Istante | undefined;
  fonti: Fonte[];
}) {
  // su schermi stretti la legenda vive dentro il cartiglio espanso
  const [aperto, setAperto] = useState(false);
  const natura = NATURA[istante.natura];
  const fontiLayer = fonti.filter((f) => layer.fonti.includes(f.id));
  return (
    <section
      className={`cartiglio${aperto ? ' cartiglio--aperto' : ''}`}
      aria-label="Cartiglio: fonte e qualità del dato"
    >
      {(() => {
        const testo = istanteB
          ? `${istante.etichetta ?? istante.anno} | ${istanteB.etichetta ?? istanteB.anno}`
          : String(istante.etichetta ?? istante.anno);
        return (
          <div
            className={`cartiglio__anno num${testo.length > 4 ? ' cartiglio__anno--lungo' : ''}`}
            aria-live="polite"
          >
            {testo}
          </div>
        );
      })()}
      <dl className="cartiglio__righe">
        <div>
          <dt>Livello</dt>
          <dd>{layer.titolo}</dd>
        </div>
        <div className={`cartiglio__natura cartiglio__natura--${istante.natura}`}>
          <dt>Natura</dt>
          <dd>
            {istanteB
              ? `${istante.anno}: ${natura.testo.toLowerCase()}; ${istanteB.anno}: ${NATURA[istanteB.natura].testo.toLowerCase()}`
              : natura.testo}
            {!istanteB && <span className="cartiglio__spiega">{natura.spiegazione}</span>}
          </dd>
        </div>
        {istante.sensore && (
          <div className="cartiglio__sensore">
            <dt>Sensore</dt>
            <dd>
              {istante.sensore}
              {istante.data && (
                <span className="cartiglio__spiega num">
                  {dataEstesa(istante.data)}
                  {istante.ora_utc ? `, ${istante.ora_utc} UTC` : ''}
                  {istante.nuvolosita_pct != null
                    ? `; nuvole ${istante.nuvolosita_pct.toLocaleString('it-IT')}%`
                    : ''}
                </span>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>Risoluzione</dt>
          <dd className="num">
            {istante.risoluzione_m ? formatMetri(istante.risoluzione_m) : 'cartografia vettoriale'}
          </dd>
        </div>
      </dl>
      <button
        type="button"
        className="cartiglio__altro"
        aria-expanded={aperto}
        onClick={() => setAperto((a) => !a)}
      >
        {aperto ? 'Chiudi' : 'Legenda e fonte'}
      </button>
      {aperto && (
        <div className="cartiglio__fonti">
          <div className="cartiglio__legenda">
            <Legenda legenda={layer.legenda} />
          </div>
          {fontiLayer.map((f) => (
            <p key={f.id}>
              <a href={f.url_pagina} rel="noopener" target="_blank">
                {f.nome}
              </a>{' '}
              — {f.ente}. Licenza {f.licenza}. Acquisito il{' '}
              {new Date(f.acquisito_il).toLocaleDateString('it-IT')}.
              <br />
              <span className="cartiglio__attr">{f.attribuzione}</span>
            </p>
          ))}
          {istante.note && <p>{istante.note}</p>}
          <p>
            <a href={`/metodologia/#${layer.id}`}>Metodo e limiti di questo livello</a>
          </p>
        </div>
      )}
    </section>
  );
}

export function Legenda({ legenda }: { legenda: TLegenda }) {
  if (legenda.tipo === 'immagine') return null;
  if (legenda.tipo === 'classi') {
    return (
      <figure className="legenda" aria-label={`Legenda: ${legenda.titolo}`}>
        <figcaption>{legenda.titolo}</figcaption>
        <ol className="legenda__strati">
          {legenda.classi.map((c) => (
            <li key={String(c.valore)}>
              <span
                className="legenda__campione"
                style={{ background: c.colore }}
                aria-hidden="true"
              />
              {c.etichetta}
            </li>
          ))}
        </ol>
      </figure>
    );
  }
  const grad = `linear-gradient(to right, ${legenda.stops.map(([v, c]) => `${c} ${((v - legenda.min) / (legenda.max - legenda.min)) * 100}%`).join(', ')})`;
  return (
    <figure className="legenda" aria-label={`Legenda: ${legenda.titolo}`}>
      <figcaption>{legenda.titolo}</figcaption>
      <div className="legenda__barra" style={{ background: grad }} aria-hidden="true" />
      <div className="legenda__estremi num">
        <span>{legenda.min.toLocaleString('it-IT')}</span>
        <span>
          {legenda.max.toLocaleString('it-IT')} {legenda.unita}
        </span>
      </div>
    </figure>
  );
}

/** Formatta una coordinata in gradi e primi (es. 45°26′). */
function gradiPrimi(v: number, asse: 'lat' | 'lng', passoPrimi: number): string {
  const tot = Math.round((Math.abs(v) * 60) / passoPrimi) * passoPrimi;
  const g = Math.floor(tot / 60);
  const p = Math.round(tot % 60);
  const emisfero = asse === 'lat' ? (v >= 0 ? 'N' : 'S') : v >= 0 ? 'E' : 'O';
  return `${g}°${String(p).padStart(2, '0')}′ ${emisfero}`;
}

function passoGraduazione(zoom: number): number {
  // primi d'arco tra due tacche
  if (zoom >= 15) return 1;
  if (zoom >= 13) return 2;
  if (zoom >= 11.5) return 5;
  if (zoom >= 10) return 10;
  return 20;
}

interface Tacca {
  pos: number;
  testo: string;
}

/**
 * Graduazioni ai margini del foglio: coordinate geografiche reali della vista corrente.
 * Con mappa ruotata le graduazioni non sarebbero corrette: vengono nascoste.
 */
export function Graduazioni({ map }: { map: MLMap | null }) {
  const [tacche, setTacche] = useState<{ x: Tacca[]; y: Tacca[] } | null>(null);
  useEffect(() => {
    if (!map) return;
    let frame = 0;
    const calcola = () => {
      frame = 0;
      if (Math.abs(map.getBearing()) > 0.5) {
        setTacche(null);
        return;
      }
      const b = map.getBounds();
      const passo = passoGraduazione(map.getZoom()) / 60;
      const c = map.getContainer();
      const w = c.clientWidth;
      const h = c.clientHeight;
      const x: Tacca[] = [];
      for (let lng = Math.ceil(b.getWest() / passo) * passo; lng <= b.getEast(); lng += passo) {
        const px = map.project([lng, b.getNorth()]).x;
        if (px > 30 && px < w - 30)
          x.push({ pos: px / w, testo: gradiPrimi(lng, 'lng', passo * 60) });
      }
      const y: Tacca[] = [];
      for (let lat = Math.ceil(b.getSouth() / passo) * passo; lat <= b.getNorth(); lat += passo) {
        const py = map.project([b.getWest(), lat]).y;
        if (py > 30 && py < h - 30)
          y.push({ pos: py / h, testo: gradiPrimi(lat, 'lat', passo * 60) });
      }
      setTacche({ x, y });
    };
    const programma = () => {
      if (!frame) frame = requestAnimationFrame(calcola);
    };
    map.on('move', programma);
    map.on('resize', programma);
    calcola();
    return () => {
      map.off('move', programma);
      map.off('resize', programma);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [map]);

  if (!tacche) return null;
  return (
    <div className="graduazioni" aria-hidden="true">
      <div className="graduazioni__alto">
        {tacche.x.map((t) => (
          <span key={t.testo} style={{ left: `${t.pos * 100}%` }}>
            {t.testo}
          </span>
        ))}
      </div>
      <div className="graduazioni__sinistra">
        {tacche.y.map((t) => (
          <span key={t.testo} style={{ top: `${t.pos * 100}%` }}>
            {t.testo}
          </span>
        ))}
      </div>
    </div>
  );
}

const GRUPPI: Record<Layer['gruppo'], string> = {
  immagini: 'Immagini dall’alto',
  costruito: 'Città costruita',
  suolo: 'Suolo e copertura',
  popolazione: 'Popolazione',
  laguna: 'Laguna',
  riferimento: 'Riferimento',
};

export function PannelloLivelli({
  layers,
  attivo,
  onScegli,
}: {
  layers: Layer[];
  attivo: string;
  onScegli: (id: string) => void;
}) {
  const gruppi = Object.entries(GRUPPI)
    .map(([k, titolo]) => ({ k, titolo, voci: layers.filter((l) => l.gruppo === k) }))
    .filter((g) => g.voci.length);
  return (
    <fieldset className="livelli">
      <legend>Livelli</legend>
      {gruppi.map((g) => (
        <div key={g.k} className="livelli__gruppo">
          <p className="livelli__titolo">{g.titolo}</p>
          {g.voci.map((l) => {
            const anni = l.istanti.map((i) => i.anno);
            return (
              <label key={l.id} className="livelli__voce">
                <input
                  type="radio"
                  name="livello"
                  value={l.id}
                  checked={attivo === l.id}
                  onChange={() => onScegli(l.id)}
                />
                <span>
                  {l.titolo}
                  <span className="livelli__anni num">
                    {anni.length > 1
                      ? `${anni[0]}–${anni[anni.length - 1]}, ${anni.length} istanti`
                      : anni[0]}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      ))}
    </fieldset>
  );
}
