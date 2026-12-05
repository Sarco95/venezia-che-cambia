/**
 * «Misura un'area»: l'utente disegna un poligono sulla mappa e ottiene la superficie edificata
 * stimata (GHSL) nelle epoche osservate, con il metodo del centro della cella dichiarato.
 * Nessuna stima di popolazione: per aree arbitrarie non esistono dati demografici affidabili.
 */
import { useEffect, useState } from 'react';
import { formatIntero } from '../../lib/format/numeri';
import {
  CELLE_MINIME,
  caricaGriglia,
  erroreControllo,
  misura,
  type Griglia,
  type Misura,
} from './misura';

interface Props {
  urlGriglia: string;
  punti: [number, number][];
  chiusa: boolean;
  onChiudi: () => void;
  onAnnullaUltimo: () => void;
  onRicomincia: () => void;
}

const NATURA: Record<string, string> = {
  osservazione: 'osservata',
  interpolazione: 'interpolata dalla fonte',
  proiezione: 'proiezione',
};

export default function PannelloArea(p: Props) {
  const [g, setG] = useState<{ griglia: Griglia; dati: Uint16Array } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    caricaGriglia(p.urlGriglia)
      .then((r) => {
        if (!vivo) return;
        // la proiezione del browser deve coincidere con quella della pipeline
        if (erroreControllo(r.griglia) > 1) setErrore('proiezione non verificata');
        else setG(r);
      })
      .catch((e: Error) => vivo && setErrore(e.message));
    return () => {
      vivo = false;
    };
  }, [p.urlGriglia]);

  const m: Misura | null =
    g && p.chiusa && p.punti.length >= 3 ? misura(g.griglia, g.dati, p.punti) : null;
  const ha = (m2: number) => `${formatIntero(m2 / 1e4)} ha`;

  return (
    <section className="area" aria-labelledby="area-titolo">
      <h2 id="area-titolo" className="area__titolo">
        Misura un'area
      </h2>
      {errore ? (
        <p className="nota" role="alert">
          La misura non è disponibile: {errore}.
        </p>
      ) : (
        <>
          <p className="nota">
            Tocca la mappa per aggiungere i vertici, poi chiudi l'area. Per un territorio
            amministrativo usa la ricerca: le sue quantità sono calcolate con più precisione.
          </p>
          <div className="esporta__azioni">
            <button
              type="button"
              className="bottone"
              disabled={p.chiusa || p.punti.length < 3}
              onClick={p.onChiudi}
            >
              Chiudi l'area
            </button>
            <button
              type="button"
              className="bottone bottone--secondario"
              disabled={p.chiusa || p.punti.length === 0}
              onClick={p.onAnnullaUltimo}
            >
              Togli l'ultimo punto
            </button>
            <button
              type="button"
              className="bottone bottone--secondario"
              disabled={p.punti.length === 0}
              onClick={p.onRicomincia}
            >
              Ricomincia
            </button>
          </div>
          <div role="status" aria-live="polite">
            {!g && <p className="nota">Carico la griglia GHSL…</p>}
            {g && !p.chiusa && <p className="nota">Vertici: {p.punti.length}</p>}
            {m && m.celle < CELLE_MINIME && (
              <p className="nota">
                L'area contiene {m.celle} celle da un ettaro con dati: troppo poche per una stima a
                100 metri. Disegna un'area più grande{m.fuori > 0 ? ' e dentro il Comune' : ''}.
              </p>
            )}
            {m && m.celle >= CELLE_MINIME && (
              <>
                <p>
                  Area disegnata: <strong className="num">{ha(m.areaM2)}</strong>, {m.celle} celle
                  con il centro all'interno
                  {m.fuori > 0 ? `; ${m.fuori} celle fuori dal Comune non sono contate` : ''}.
                </p>
                <table className="tabella-cambio">
                  <caption className="sr-only">Superficie edificata stimata nell'area</caption>
                  <thead>
                    <tr>
                      <th scope="col">Epoca</th>
                      <th scope="col" className="num">
                        Edificato
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {m.epoche.map((e) => (
                      <tr key={e.anno}>
                        <th scope="row">
                          {e.anno}
                          {e.natura !== 'osservazione' && (
                            <span className="nota"> ({NATURA[e.natura] ?? e.natura})</span>
                          )}
                        </th>
                        <td className="num">{ha(e.edificatoM2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="nota">
                  {g?.griglia.fonte}. Metodo del centro della cella: ogni cella da 100 m conta per
                  intero se il centro cade nell'area. Il risultato è arrotondato all'ettaro e non
                  descrive i singoli edifici. Nessuna stima di popolazione per aree disegnate.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
