import { useEffect, useRef } from 'react';
import { supabase } from './supabase';
// Dipanggil dengan event null setiap kali (kembali) tersambung, supaya yang terlewat bisa diambil dari database.
export function useTopic(topic: string | null, on: (event: string | null, payload: Record<string, unknown>) => void) {
  const latest = useRef(on);
  useEffect(() => { latest.current = on; });
  useEffect(() => {
    if (!topic) return;
    let live = true, channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.realtime.setAuth().then(() => {
      if (!live) return;
      channel = supabase.channel(topic, { config: { private: true } })
        .on('broadcast', { event: '*' }, (m) => latest.current(m.event, m.payload as Record<string, unknown>))
        .subscribe((s) => { if (s === 'SUBSCRIBED') latest.current(null, {}); });
    });
    return () => { live = false; if (channel) void supabase.removeChannel(channel); };
  }, [topic]);
}
