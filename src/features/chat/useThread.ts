import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toAppError } from '@/lib/errors';
import { upload } from '@/lib/image';
import { ask, supabase } from '@/lib/supabase';
import { useTopic } from '@/lib/useTopic';
import { merge, restore, type Local, type Row } from './outbox';

export function useThread(threadId: string, me: string, onOffer?: () => void) {
  const [rows, setRows] = useState<Row[]>([]), [local, setLocal] = useState<Local[]>([]), [state, setState] = useState<'loading' | 'ok' | 'error' | 'offline'>('loading');
  const key = `begawe.kirim.${me}.${threadId}`, box = useRef<Local[]>([]);
  const put = useCallback((f: (l: Local[]) => Local[]) => { box.current = f(box.current); setLocal(box.current); void AsyncStorage.setItem(key, JSON.stringify(box.current)); }, [key]);
  const add = useCallback((r: Row[]) => setRows((old) => { const m = new Map(old.map((x) => [x.id, x])); r.forEach((x) => m.set(x.id, x)); return [...m.values()]; }), []);
  const refresh = useCallback(async () => {
    // 100 pesan terakhir. shortcut: riwayat lebih lama belum bisa digulir, tambahkan saat ada yang membutuhkannya.
    try { add(await ask<Row[]>(supabase.from('messages').select('id, sender_id, body, photo_path, created_at').eq('thread_id', threadId).order('created_at', { ascending: false }).limit(100))); setState('ok'); }
    catch (e) { setState((s) => s === 'ok' ? s : toAppError(e).code === 'offline' ? 'offline' : 'error'); }
  }, [threadId, add]);
  useEffect(() => { let on = true; void AsyncStorage.getItem(key).then((s) => { if (on) { box.current = [...restore(s), ...box.current]; setLocal(box.current); } }); void refresh(); return () => { on = false; }; }, [key, refresh]);
  useTopic(`thread:${threadId}`, (event, p) => { if (event === null) void refresh(); else if (event === 'message') add([p as unknown as Row]); else if (event === 'offer') onOffer?.(); });

  const push = useCallback(async (l: Local) => {
    try {
      const photo_path = l.photoUri ? await upload('attachments', l.photoUri, l.id) : null;
      const { error } = await supabase.from('messages').insert({ id: l.id, thread_id: threadId, body: l.body ?? null, photo_path });
      if (error && error.code !== '23505') throw error; // 23505: ternyata sudah terkirim
      add([{ id: l.id, sender_id: me, body: l.body ?? null, photo_path, created_at: l.created_at }]);
      put((x) => x.filter((y) => y.id !== l.id));
    } catch { put((x) => x.map((y) => y.id === l.id ? { ...y, state: 'failed' } : y)); }
  }, [threadId, me, add, put]);
  const send = useCallback((input: { body?: string; photoUri?: string }) => { const l: Local = { ...input, id: randomUUID(), created_at: new Date().toISOString(), state: 'sending' }; put((x) => [...x, l]); void push(l); }, [push, put]);
  const retry = useCallback((id: string) => { const l = box.current.find((x) => x.id === id && x.state === 'failed'); if (!l) return; put((x) => x.map((y) => y.id === id ? { ...y, state: 'sending' } : y)); void push({ ...l, state: 'sending' }); }, [push, put]);
  return { items: useMemo(() => merge(rows, local, me), [rows, local, me]), state, refresh, send, retry };
}
