import { useSyncExternalStore } from 'react';
import type { StatoAtlante, Store } from './state';

export function useStato<T>(store: Store, selettore: (s: StatoAtlante) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selettore(store.get()),
    () => selettore(store.get()),
  );
}

export function preferisceMovimentoRidotto(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
