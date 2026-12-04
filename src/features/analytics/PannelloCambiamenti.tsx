/**
 * Modalità «Che cosa è cambiato?»: scelta del tema e di due date compatibili, quantificazione
 * per territorio. Solo confronti metodologicamente omogenei (definiti dalla pipeline); la
 * variazione demografica è calcolata qui dalle serie anagrafiche per quartiere.
 */
import { useMemo } from 'react';
import type { ProdottoCambiamento, SeriePopolazioneQuartiere } from './tipi';
import {
  formatDecimale,
  formatIntero,
  formatVariazione,
  variazionePercentuale,
} from '../../lib/format/numeri';

export type Tema = 'edificato' | 'copertura' | 'residenti';

export interface SceltaCambiamento {
  tema: Tema;
  /** id del prodotto (edificato, copertura) oppure «residenti-AAAA-BBBB» */
  id: string;
}

interface Props {
  prodotti: ProdottoCambiamento[];
  quartieri: SeriePopolazioneQuartiere[];
  nomiTerritori: Record<string, string>;
  scelta: SceltaCambiamento;
  onScelta: (s: SceltaCambiamento) => void;
  territorio: string;
  onTerritorio: (t: string) => void;
}

const ha = (m2: number) => m2 / 1e4;

export function anniResidenti(q: SeriePopolazioneQuartiere[]): number[] {
  const anni = new Set<number>();
  for (const x of q)
    for (const [a, v] of Object.entries(x.serie)) if (v != null) anni.add(Number(a));
  return [...anni].sort((a, b) => a - b);
}

export function variazioniResidenti(q: SeriePopolazioneQuartiere[], da: number, a: number) {
  return q
    .map((x) => {
      const v0 = x.serie[String(da)] ?? null;
      const v1 = x.serie[String(a)] ?? null;
      return { id: x.id, nome: x.nome, v0, v1, pct: variazionePercentuale(v0, v1) };
    })
    .sort((p, r) => (p.pct ?? 0) - (r.pct ?? 0));
}

export function sceltaPredefinita(prodotti: ProdottoCambiamento[]): SceltaCambiamento {
  const ed = prodotti
    .filter((p) => p.tema === 'edificato')
    .sort((p, r) => r.a - r.da - (p.a - p.da))[0];
  return ed ? { tema: 'edificato', id: ed.id } : { tema: 'residenti', id: 'residenti-1997-2025' };
}

export default function PannelloCambiamenti({
  prodotti,
  quartieri,
  nomiTerritori,
  scelta,
  onScelta,
  territorio,
  onTerritorio,
}: Props) {
  const perTema = (t: Tema) =>
    prodotti.filter((p) => p.tema === t).sort((p, r) => p.da - r.da || p.a - r.a);
  const temi: { id: Tema; nome: string; disponibile: boolean }[] = [
    { id: 'edificato', nome: 'Superficie edificata', disponibile: perTema('edificato').length > 0 },
    { id: 'copertura', nome: 'Copertura del suolo', disponibile: perTema('copertura').length > 0 },
    { id: 'residenti', nome: 'Residenti per quartiere', disponibile: quartieri.length > 0 },
  ];
  const anniRes = useMemo(() => anniResidenti(quartieri), [quartieri]);
  const prodotto = prodotti.find((p) => p.id === scelta.id);
  const [resDa, resA] =
    scelta.tema === 'residenti' ? scelta.id.split('-').slice(1).map(Number) : [0, 0];

  const scegliTema = (t: Tema) => {
    if (t === 'residenti') {
      onScelta({ tema: t, id: `residenti-${anniRes[0]}-${anniRes[anniRes.length - 1]}` });
    } else {
      const lista = perTema(t);
      const ampio = [...lista].sort((p, r) => r.a - r.da - (p.a - p.da))[0];
      if (ampio) onScelta({ tema: t, id: ampio.id });
    }
  };

  const territori = Object.entries(nomiTerritori).filter(
    ([id]) => id === 'comune' || /^m\d$/.test(id),
  );

  return (
    <div className="cambiamenti">
      <fieldset className="modalita">
        <legend>Che cosa misurare</legend>
        {temi.map((t) => (
          <label key={t.id} className={t.disponibile ? '' : 'disattivo'}>
            <input
              type="radio"
              name="tema"
              disabled={!t.disponibile}
              checked={scelta.tema === t.id}
              onChange={() => scegliTema(t.id)}
            />
            {t.nome}
          </label>
        ))}
      </fieldset>

      {scelta.tema !== 'residenti' && (
        <label className="campo campo--blocco">
          <span>Tra</span>
          <select
            value={scelta.id}
            onChange={(e) => onScelta({ tema: scelta.tema, id: e.target.value })}
          >
            {perTema(scelta.tema).map((p) => (
              <option key={p.id} value={p.id}>
                {p.da} e {p.a}
              </option>
            ))}
          </select>
        </label>
      )}

      {scelta.tema === 'residenti' && anniRes.length > 1 && (
        <div className="cambiamenti__anni">
          <label className="campo">
            <span>Dal</span>
            <select
              value={resDa}
              onChange={(e) =>
                onScelta({ tema: 'residenti', id: `residenti-${e.target.value}-${resA}` })
              }
            >
              {anniRes
                .filter((a) => a < (resA ?? 0))
                .map((a) => (
                  <option key={a}>{a}</option>
                ))}
            </select>
          </label>
          <label className="campo">
            <span>al</span>
            <select
              value={resA}
              onChange={(e) =>
                onScelta({ tema: 'residenti', id: `residenti-${resDa}-${e.target.value}` })
              }
            >
              {anniRes
                .filter((a) => a > (resDa ?? 0))
                .map((a) => (
                  <option key={a}>{a}</option>
                ))}
            </select>
          </label>
        </div>
      )}

      {scelta.tema !== 'residenti' && (
        <label className="campo campo--blocco">
          <span>Territorio</span>
          <select value={territorio} onChange={(e) => onTerritorio(e.target.value)}>
            {territori.map(([id, nome]) => (
              <option key={id} value={id}>
                {nome}
              </option>
            ))}
          </select>
        </label>
      )}

      {prodotto?.tema === 'edificato' && (
        <Edificato p={prodotto} territorio={territorio} nomi={nomiTerritori} />
      )}
      {prodotto?.tema === 'copertura' && <Copertura p={prodotto} territorio={territorio} />}
      {scelta.tema === 'residenti' && resDa && resA ? (
        <Residenti q={quartieri} da={resDa} a={resA} />
      ) : null}
      {prodotto && <p className="cambiamenti__nota">{prodotto.nota}</p>}
    </div>
  );
}

function Edificato({
  p,
  territorio,
  nomi,
}: {
  p: ProdottoCambiamento;
  territorio: string;
  nomi: Record<string, string>;
}) {
  const s = p.statistiche[territorio];
  const munic = Object.entries(p.statistiche)
    .filter(([id]) => /^m\d$/.test(id))
    .map(([id, v]) => ({ id, nome: nomi[id] ?? id, saldo: ha(v['saldo_m2'] ?? 0) }))
    .sort((a, b) => b.saldo - a.saldo);
  const max = Math.max(...munic.map((m) => Math.abs(m.saldo)), 1);
  if (!s) return <p>Nessun dato per questo territorio.</p>;
  return (
    <div className="cambiamenti__misure">
      <dl className="cifre-cambio">
        <div>
          <dt>Nuova superficie edificata</dt>
          <dd className="num">{formatDecimale(ha(s['aumenti_m2'] ?? 0), 0)} ha</dd>
        </div>
        <div>
          <dt>Superficie edificata scomparsa</dt>
          <dd className="num">{formatDecimale(ha(s['diminuzioni_m2'] ?? 0), 0)} ha</dd>
        </div>
        <div>
          <dt>
            Saldo {p.da}–{p.a}
          </dt>
          <dd className="num">{formatVariazione(ha(s['saldo_m2'] ?? 0), 0)} ha</dd>
        </div>
      </dl>
      <p className="cambiamenti__titoletto">Saldo per municipalità</p>
      <ul
        className="barre"
        aria-label={`Saldo della superficie edificata ${p.da}–${p.a} per municipalità, in ettari`}
      >
        {munic.map((m) => (
          <li key={m.id}>
            <span className="barre__nome">{m.nome.replace(/\s*\(.*\)$/, '')}</span>
            <span className="barre__traccia" aria-hidden="true">
              <span
                className="barre__barra"
                style={{
                  width: `${(Math.abs(m.saldo) / max) * 100}%`,
                  background: m.saldo >= 0 ? '#c85d4b' : '#4f9a94',
                }}
              />
            </span>
            <span className="barre__valore num">{formatVariazione(m.saldo, 0)} ha</span>
          </li>
        ))}
      </ul>
      <Legenda voci={p.legenda} titolo="Variazione della quota edificata della cella" />
    </div>
  );
}

function Copertura({ p, territorio }: { p: ProdottoCambiamento; territorio: string }) {
  const s = p.statistiche[territorio] ?? {};
  const voci = p.legenda.map((v) => ({ ...v, ha: s[String(v.valore)] ?? 0 }));
  const max = Math.max(...voci.map((v) => v.ha), 0.01);
  const totale = voci.reduce((t, v) => t + v.ha, 0);
  return (
    <div className="cambiamenti__misure">
      <p className="cambiamenti__titoletto">
        Superfici che hanno cambiato classe tra {p.da} e {p.a}:{' '}
        <strong className="num">{formatDecimale(totale, 1)} ha</strong>
      </p>
      <ul className="barre" aria-label="Ettari per tipo di trasformazione">
        {voci.map((v) => (
          <li key={String(v.valore)}>
            <span className="barre__nome">{v.etichetta}</span>
            <span className="barre__traccia" aria-hidden="true">
              <span
                className="barre__barra"
                style={{ width: `${(v.ha / max) * 100}%`, background: v.colore }}
              />
            </span>
            <span className="barre__valore num">{formatDecimale(v.ha, 1)} ha</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Residenti({ q, da, a }: { q: SeriePopolazioneQuartiere[]; da: number; a: number }) {
  const righe = variazioniResidenti(q, da, a);
  return (
    <div className="cambiamenti__misure">
      <figure
        className="legenda legenda--diverge"
        aria-label="Legenda: variazione percentuale dei residenti"
      >
        <figcaption>Variazione dei residenti</figcaption>
        <div className="legenda__barra legenda__barra--diverge" aria-hidden="true" />
        <div className="legenda__estremi num">
          <span>−30% o meno</span>
          <span>0</span>
          <span>+30% o più</span>
        </div>
      </figure>
      <div
        className="scorri"
        tabIndex={0}
        role="region"
        aria-label="Tabella delle variazioni per quartiere"
      >
        <table className="tabella-cambio">
          <thead>
            <tr>
              <th scope="col">Quartiere</th>
              <th scope="col">{da}</th>
              <th scope="col">{a}</th>
              <th scope="col">Variazione</th>
            </tr>
          </thead>
          <tbody>
            {righe.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.nome}</th>
                <td className="num">{formatIntero(r.v0)}</td>
                <td className="num">{formatIntero(r.v1)}</td>
                <td className="num">{r.pct == null ? 'n.d.' : `${formatVariazione(r.pct, 1)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="cambiamenti__nota">
        Residenti iscritti all'anagrafe al 31 dicembre, nei 12 quartieri della delimitazione
        1997–2005 (confini Istat 2011). Fonte: Comune di Venezia, Servizio Statistica.
      </p>
    </div>
  );
}

function Legenda({
  voci,
  titolo,
}: {
  voci: { etichetta: string; colore: string }[];
  titolo: string;
}) {
  return (
    <figure className="legenda" aria-label={`Legenda: ${titolo}`}>
      <figcaption>{titolo}</figcaption>
      <ol className="legenda__strati">
        {voci.map((v) => (
          <li key={v.etichetta}>
            <span
              className="legenda__campione"
              style={{ background: v.colore }}
              aria-hidden="true"
            />
            {v.etichetta}
          </li>
        ))}
      </ol>
      <p className="cambiamenti__nota">
        Celle senza colore: variazione inferiore a 5 punti o nessun edificio.
      </p>
    </figure>
  );
}
