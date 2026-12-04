/**
 * Il righello del tempo: una scala grafica su cui compaiono tacche solo negli anni
 * documentati. La spaziatura irregolare delle tacche mostra dove la documentazione si dirada.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Istante } from '../../lib/validation/manifest';
import {
  etichetteVisibili,
  posizione,
  precedente,
  successivo,
  tempiDiPermanenza,
  type DurataRiproduzione,
} from './logic';

interface Props {
  istanti: Istante[];
  anno: number;
  onAnno: (anno: number) => void;
  ridotto: boolean;
  etichetta: string;
}

const ETICHETTE_NATURA: Record<Istante['natura'], string> = {
  osservazione: 'osservato',
  stima: 'stimato',
  interpolazione: 'interpolato',
  proiezione: 'proiezione',
  documento: 'documento',
};

export default function Righello({ istanti, anno, onAnno, ridotto, etichetta }: Props) {
  const anni = istanti.map((i) => i.anno);
  const [inRiproduzione, setInRiproduzione] = useState(false);
  const [durata, setDurata] = useState<DurataRiproduzione>(20);
  const [velocita, setVelocita] = useState(1);
  const [loop, setLoop] = useState(false);
  const timer = useRef<number | null>(null);
  const annoRef = useRef(anno);
  useEffect(() => {
    annoRef.current = anno;
  }, [anno]);

  const ferma = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setInRiproduzione(false);
  }, []);

  useEffect(() => {
    if (!inRiproduzione) return;
    const tempi = tempiDiPermanenza(anni, durata, velocita, ridotto ? 1500 : 600);
    const passo = () => {
      const i = anni.indexOf(annoRef.current);
      const prossimo = successivo(annoRef.current, anni, loop);
      if (prossimo === null) {
        ferma();
        return;
      }
      onAnno(prossimo);
      const j = anni.indexOf(prossimo);
      timer.current = window.setTimeout(passo, tempi[j] ?? tempi[i] ?? 1000);
    };
    timer.current = window.setTimeout(passo, tempi[anni.indexOf(annoRef.current)] ?? 1000);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
    // la serie di anni cambia solo con il layer: il gioco si ferma in quel caso
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRiproduzione, durata, velocita, loop]);

  // al cambio di layer il componente viene ricreato (key nel genitore): la riproduzione si ferma
  // sospende quando la scheda non è visibile
  useEffect(() => {
    const vis = () => document.hidden && ferma();
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [ferma]);

  const avvia = () => {
    if (successivo(anno, anni, loop) === null) onAnno(anni[0] ?? anno);
    setInRiproduzione(true);
  };
  const stop = () => {
    ferma();
    onAnno(anni[0] ?? anno);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const azioni: Record<string, () => number | null> = {
      ArrowRight: () => successivo(anno, anni, false),
      ArrowUp: () => successivo(anno, anni, false),
      ArrowLeft: () => precedente(anno, anni),
      ArrowDown: () => precedente(anno, anni),
      Home: () => anni[0] ?? null,
      End: () => anni[anni.length - 1] ?? null,
    };
    const azione = azioni[e.key];
    if (!azione) return;
    const nuovo = azione();
    e.preventDefault();
    ferma();
    if (nuovo !== null) onAnno(nuovo);
  };

  const corrente = istanti.find((i) => i.anno === anno);
  const testoValore = corrente
    ? `${corrente.etichetta ?? corrente.anno}, ${ETICHETTE_NATURA[corrente.natura]}`
    : String(anno);
  const singolo = anni.length < 2;
  const nature = [...new Set(istanti.map((i) => i.natura))];
  const conEtichetta = etichetteVisibili(anni, anno);

  return (
    <div className="righello">
      <div className="righello__comandi" role="group" aria-label="Riproduzione">
        {inRiproduzione ? (
          <button type="button" className="tasto" onClick={ferma}>
            Pausa
          </button>
        ) : (
          <button
            type="button"
            className="tasto tasto--primario"
            onClick={avvia}
            disabled={singolo}
          >
            Riproduci
          </button>
        )}
        <button type="button" className="tasto" onClick={stop} disabled={singolo}>
          Stop
        </button>
        <label className="campo">
          <span>Durata</span>
          <select
            value={durata}
            onChange={(e) => setDurata(Number(e.target.value) as DurataRiproduzione)}
          >
            <option value={20}>20 secondi</option>
            <option value={60}>60 secondi</option>
          </select>
        </label>
        <label className="campo">
          <span>Velocità</span>
          <select value={velocita} onChange={(e) => setVelocita(Number(e.target.value))}>
            <option value={0.5}>0,5×</option>
            <option value={1}>1×</option>
            <option value={2}>2×</option>
          </select>
        </label>
        <label className="campo campo--spunta">
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          <span>Ripeti</span>
        </label>
      </div>

      <div
        className="righello__scala"
        role="slider"
        tabIndex={0}
        aria-label={etichetta}
        aria-valuemin={anni[0]}
        aria-valuemax={anni[anni.length - 1]}
        aria-valuenow={anno}
        aria-valuetext={testoValore}
        onKeyDown={onKey}
      >
        <div className="righello__linea" aria-hidden="true" />
        {istanti.map((ist, k) => {
          const x = posizione(ist.anno, anni) * 100;
          const attivo = ist.anno === anno;
          const estremo = k === 0 || k === istanti.length - 1;
          const muta = !conEtichetta.has(ist.anno);
          return (
            <button
              type="button"
              key={ist.anno}
              tabIndex={-1}
              className={`tacca tacca--${ist.natura}${attivo ? ' tacca--attiva' : ''}${estremo ? ' tacca--estremo' : ''}${muta ? ' tacca--muta' : ''}${muta ? ' tacca--muta' : ''}`}
              style={{ left: `${x}%` }}
              onClick={() => {
                ferma();
                onAnno(ist.anno);
              }}
              aria-label={`${ist.etichetta ?? ist.anno}, ${ETICHETTE_NATURA[ist.natura]}`}
            >
              <span className="tacca__segno" aria-hidden="true" />
              <span className="tacca__anno num">{ist.etichetta ?? ist.anno}</span>
            </button>
          );
        })}
      </div>
      <p className="righello__nota">
        Tacche solo negli anni documentati.
        {nature.map((n) => (
          <span key={n} className="righello__voce">
            <span className={`segno segno--${n}`} aria-hidden="true" /> {ETICHETTE_NATURA[n]}
          </span>
        ))}
      </p>
    </div>
  );
}
