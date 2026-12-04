/** Logica pura della timeline: nessuna dipendenza dal DOM, testata in tests/unit. */

export type DurataRiproduzione = 20 | 60;

/** Posizione (0–1) di un anno sul righello: la scala è proporzionale al tempo reale. */
export function posizione(anno: number, anni: readonly number[]): number {
  const min = anni[0];
  const max = anni[anni.length - 1];
  if (min === undefined || max === undefined || max === min) return 0;
  return (anno - min) / (max - min);
}

export function successivo(anno: number, anni: readonly number[], loop: boolean): number | null {
  const i = anni.indexOf(anno);
  if (i === -1) return anni[0] ?? null;
  if (i < anni.length - 1) return anni[i + 1] ?? null;
  return loop ? (anni[0] ?? null) : null;
}

export function precedente(anno: number, anni: readonly number[]): number | null {
  const i = anni.indexOf(anno);
  if (i <= 0) return null;
  return anni[i - 1] ?? null;
}

/**
 * Tempo di permanenza su ciascun anno per percorrere l'intera serie nella durata scelta.
 * La durata è ripartita in proporzione agli anni trascorsi tra un istante e il successivo,
 * così che la riproduzione rispetti il ritmo del tempo reale (un salto di 20 anni dura più
 * di uno di 5), con un minimo per lasciare leggibile ogni immagine.
 */
export function tempiDiPermanenza(
  anni: readonly number[],
  durataSecondi: number,
  speed = 1,
  minimoMs = 600,
): number[] {
  if (anni.length < 2) return anni.map(() => durataSecondi * 1000);
  const intervalli = anni.slice(1).map((a, i) => a - (anni[i] ?? a));
  const totaleAnni = intervalli.reduce((s, x) => s + x, 0);
  const totaleMs = (durataSecondi * 1000) / speed;
  // l'ultimo istante resta visibile per un passo medio
  const medio = totaleMs / anni.length;
  const disponibili = Math.max(totaleMs - medio, 0);
  const tempi = intervalli.map((x) => Math.max(minimoMs / speed, (x / totaleAnni) * disponibili));
  tempi.push(Math.max(minimoMs / speed, medio));
  return tempi;
}

/** Etichetta leggibile della distanza tra due anni documentati. */
export function scarto(a: number, b: number): string {
  const d = Math.abs(b - a);
  return d === 1 ? '1 anno' : `${d} anni`;
}

/**
 * Anni con etichetta visibile sul righello: si evita la sovrapposizione tenendo una distanza
 * minima (in frazione della lunghezza) tra etichette. L'anno attivo ha sempre la precedenza,
 * poi gli estremi, poi gli altri da sinistra a destra.
 */
export function etichetteVisibili(
  anni: readonly number[],
  attivo: number,
  distanzaMin = 0.05,
): Set<number> {
  const pos = (a: number) => posizione(a, anni);
  const scelti: number[] = [];
  const ok = (a: number) => scelti.every((b) => Math.abs(pos(a) - pos(b)) >= distanzaMin);
  const ordine = [attivo, anni[0], anni[anni.length - 1], ...anni].filter(
    (a): a is number => a !== undefined && anni.includes(a),
  );
  for (const a of ordine) if (!scelti.includes(a) && ok(a)) scelti.push(a);
  return new Set(scelti);
}
