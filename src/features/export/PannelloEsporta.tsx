/**
 * Pannello di esportazione: genera davvero il file nel browser e lo offre da scaricare.
 * Le opzioni non disponibili (video senza MediaRecorder, serie con un solo anno) sono disattivate
 * e lo dicono. Il componente va montato con key={layer.id}: il titolo riparte da quello del livello.
 */
import { useEffect, useRef, useState } from 'react';
import type { Layer } from '../../lib/validation/manifest';
import type { Vista } from '../map/state';
import {
  caricaFont,
  type Contesto,
  type Formato,
  immaginePng,
  nomeFile,
  preparaFotogrammi,
  video,
  videoDisponibile,
} from './esporta';

interface Props {
  layer: Layer;
  anno: number;
  vista: () => Vista | null;
  latoVista: () => number;
  basemap: string | null;
  territori: string | null;
  attribuzioneBase: string | null;
}

type Tipo = 'png' | 'video20' | 'video60';

export default function PannelloEsporta(p: Props) {
  const [formato, setFormato] = useState<Formato>('16:9');
  const [tipo, setTipo] = useState<Tipo>('png');
  const [titolo, setTitolo] = useState(p.layer.titolo);
  const [stato, setStato] = useState<string>('');
  const [lavoro, setLavoro] = useState(false);
  const [risultato, setRisultato] = useState<{ url: string; nome: string; tipo: string } | null>(
    null,
  );
  const ctrl = useRef<AbortController | null>(null);
  const [puoVideo] = useState(() => videoDisponibile());
  const serie = p.layer.istanti.length > 1;

  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(
    () => () => {
      if (risultato) URL.revokeObjectURL(risultato.url);
    },
    [risultato],
  );

  async function crea() {
    const vista = p.vista();
    if (!vista) return;
    ctrl.current?.abort();
    const ac = new AbortController();
    ctrl.current = ac;
    setLavoro(true);
    setRisultato(null);
    const ctx: Contesto = {
      layer: p.layer,
      vista,
      latoVista: p.latoVista(),
      basemap: p.basemap,
      territori: p.territori,
      attribuzioneBase: p.attribuzioneBase,
      titolo: titolo.trim() || p.layer.titolo,
      formato,
    };
    try {
      await caricaFont();
      if (tipo === 'png') {
        setStato('Disegno la mappa…');
        const f = await preparaFotogrammi(ctx, [p.anno], () => undefined, ac.signal);
        const img = f.get(p.anno);
        if (!img) throw new Error('mappa non disegnata');
        const blob = await immaginePng(ctx, img, p.anno);
        setRisultato({
          url: URL.createObjectURL(blob),
          nome: nomeFile(p.layer, [p.anno], formato, 'png'),
          tipo: 'Immagine PNG',
        });
      } else {
        const durata = tipo === 'video20' ? 20 : 60;
        const anni = p.layer.istanti.map((i) => i.anno);
        const f = await preparaFotogrammi(
          ctx,
          anni,
          (k, n) => setStato(`Preparo gli anni documentati: ${k} di ${n}`),
          ac.signal,
        );
        setStato(`Registro il video: 0 di ${durata} secondi. Tieni questa scheda in primo piano.`);
        const { blob, estensione } = await video(
          ctx,
          f,
          anni,
          durata,
          (s) =>
            setStato(
              `Registro il video: ${s} di ${durata} secondi. Tieni questa scheda in primo piano.`,
            ),
          ac.signal,
        );
        f.forEach((b) => b.close());
        setRisultato({
          url: URL.createObjectURL(blob),
          nome: nomeFile(p.layer, anni, formato, estensione, durata),
          tipo: `Video ${estensione.toUpperCase()}, ${durata} secondi`,
        });
      }
      setStato('File pronto.');
    } catch (e) {
      setStato(
        e instanceof DOMException && e.name === 'AbortError'
          ? 'Esportazione annullata.'
          : `Esportazione non riuscita: ${(e as Error).message}`,
      );
    } finally {
      setLavoro(false);
    }
  }

  return (
    <details className="esporta">
      <summary>Esporta immagine o video</summary>
      <fieldset className="modalita" disabled={lavoro}>
        <legend className="sr-only">Formato</legend>
        <p className="esporta__etichetta">Formato</p>
        {(['16:9', '9:16', '1:1'] as Formato[]).map((f) => (
          <label key={f}>
            <input
              type="radio"
              name="esporta-formato"
              checked={formato === f}
              onChange={() => setFormato(f)}
            />
            {f === '16:9' ? 'Orizzontale 16:9' : f === '9:16' ? 'Verticale 9:16' : 'Quadrato 1:1'}
          </label>
        ))}
      </fieldset>
      <fieldset className="modalita" disabled={lavoro}>
        <legend className="sr-only">File</legend>
        <p className="esporta__etichetta">File</p>
        <label>
          <input
            type="radio"
            name="esporta-tipo"
            checked={tipo === 'png'}
            onChange={() => setTipo('png')}
          />
          Immagine dell'anno mostrato (PNG)
        </label>
        {(['video20', 'video60'] as const).map((t) => (
          <label key={t} className={puoVideo && serie ? '' : 'disattivo'}>
            <input
              type="radio"
              name="esporta-tipo"
              disabled={!puoVideo || !serie}
              checked={tipo === t}
              onChange={() => setTipo(t)}
            />
            Video di tutti gli anni, {t === 'video20' ? '20' : '60'} secondi
          </label>
        ))}
        {!puoVideo && (
          <p className="nota">Questo browser non permette di registrare video dalla pagina.</p>
        )}
        {puoVideo && !serie && <p className="nota">Il livello ha un solo anno documentato.</p>}
      </fieldset>
      <label className="campo esporta__titolo">
        <span>Titolo nel file</span>
        <input
          type="text"
          value={titolo}
          maxLength={80}
          disabled={lavoro}
          onChange={(e) => setTitolo(e.target.value)}
        />
      </label>
      <p className="nota">
        Il file contiene sempre anno, natura del dato, legenda, fonte e attribuzione.
      </p>
      <div className="esporta__azioni">
        <button type="button" className="bottone" onClick={crea} disabled={lavoro}>
          Crea il file
        </button>
        {lavoro && (
          <button
            type="button"
            className="bottone bottone--secondario"
            onClick={() => ctrl.current?.abort()}
          >
            Annulla
          </button>
        )}
      </div>
      <p className="esporta__stato" role="status" aria-live="polite">
        {stato}
      </p>
      {risultato && (
        <p>
          <a className="bottone" href={risultato.url} download={risultato.nome}>
            Scarica: {risultato.tipo}
          </a>
        </p>
      )}
    </details>
  );
}
