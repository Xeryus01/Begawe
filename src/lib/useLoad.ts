import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { toAppError } from './errors';
export type LoadState = 'loading' | 'ok' | 'error' | 'offline';
// Memuat saat layar dibuka atau dilihat lagi. Data lama tetap tampil selama pemuatan ulang.
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const turn = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try { const d = await run(); if (mine === turn.current) { setData(d); setState('ok'); } }
    catch (e) { if (mine === turn.current) setState(toAppError(e).code === 'offline' ? 'offline' : 'error'); }
  }, [run]);
  useFocusEffect(useCallback(() => { setState((s) => s === 'ok' ? s : 'loading'); void reload(); return () => { turn.current++; }; }, [reload]));
  return { data, state, reload, setData };
}
