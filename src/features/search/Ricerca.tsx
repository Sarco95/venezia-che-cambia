/**
 * Ricerca geografica locale: indice costruito al build dai dati pubblicati (territori e località),
 * nessun servizio di geocoding esterno, nessuna ricerca registrata.
 */
import { useId, useMemo, useState } from 'react';

export interface VoceIndice {
  /** territorio da inquadrare (per le località: il quartiere che le contiene) */
  id: string;
  nome: string;
  tipo: 'Comune' | 'Municipalità' | 'Quartiere' | 'Località';
  /** per le località: nome del quartiere */
  dentro?: string;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ');

export function cerca(indice: VoceIndice[], q: string, max = 8): VoceIndice[] {
  const t = norm(q).trim();
  if (t.length < 2) return [];
  const parole = t.split(/\s+/);
  return indice
    .map((v) => {
      const n = norm(v.nome);
      if (!parole.every((p) => n.includes(p))) return null;
      return { v, punti: (n.startsWith(t) ? 0 : 1) + (v.tipo === 'Località' ? 0.5 : 0) };
    })
    .filter((x): x is { v: VoceIndice; punti: number } => x !== null)
    .sort((a, b) => a.punti - b.punti || a.v.nome.localeCompare(b.v.nome, 'it'))
    .slice(0, max)
    .map((x) => x.v);
}

export default function Ricerca({
  indice,
  onScegli,
}: {
  indice: VoceIndice[];
  onScegli: (v: VoceIndice) => void;
}) {
  const [q, setQ] = useState('');
  const [attivo, setAttivo] = useState(0);
  const risultati = useMemo(() => cerca(indice, q), [indice, q]);
  const idLista = useId();
  const scegli = (v: VoceIndice) => {
    onScegli(v);
    setQ('');
  };
  return (
    <div className="ricerca" role="search">
      <label className="ricerca__etichetta" htmlFor={`${idLista}-in`}>
        Cerca un luogo
      </label>
      <input
        id={`${idLista}-in`}
        type="search"
        autoComplete="off"
        placeholder="Quartiere, località, municipalità"
        value={q}
        role="combobox"
        aria-expanded={risultati.length > 0}
        aria-controls={idLista}
        aria-activedescendant={risultati.length ? `${idLista}-${attivo}` : undefined}
        onChange={(e) => {
          setQ(e.target.value);
          setAttivo(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setAttivo((a) => Math.min(a + 1, risultati.length - 1));
          else if (e.key === 'ArrowUp') setAttivo((a) => Math.max(a - 1, 0));
          else if (e.key === 'Enter' && risultati[attivo]) scegli(risultati[attivo]);
          else if (e.key === 'Escape') setQ('');
          else return;
          e.preventDefault();
        }}
      />
      {risultati.length > 0 && (
        <ul id={idLista} role="listbox" className="ricerca__risultati">
          {risultati.map((v, i) => (
            <li
              key={`${v.tipo}-${v.nome}-${v.id}`}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={i === attivo}
              onMouseDown={(e) => {
                e.preventDefault();
                scegli(v);
              }}
            >
              <span>{v.nome}</span>
              <span className="ricerca__tipo">
                {v.tipo}
                {v.dentro ? `, nel quartiere ${v.dentro}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && risultati.length === 0 && (
        <p className="ricerca__vuoto">Nessun luogo con questo nome nei dati del progetto.</p>
      )}
    </div>
  );
}
