import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { rpc } from '@/lib/supabase';
export type OrderInput = { serviceId: string; providerId: string; price: number; lat: number; lng: number; district: string; address: string; scheduledAt: string | null };
// Id pesanan dibuat sekali per pilihan. Mengirim ulang setelah sinyal putus tidak menjadi dua pesanan.
export function useCreateOrder() {
  const draft = useRef<{ key: string; id: string } | null>(null), lock = useRef(false);
  const [busy, setBusy] = useState(false);
  async function submit(i: OrderInput): Promise<string | null> {
    if (lock.current) return null;
    lock.current = true; setBusy(true);
    const key = [i.serviceId, i.providerId, i.scheduledAt].join();
    if (draft.current?.key !== key) draft.current = { key, id: randomUUID() };
    try {
      const id = await rpc<string>('create_order', { p_id: draft.current.id, p_service_id: i.serviceId, p_provider_id: i.providerId, p_price_seen: i.price, p_lat: i.lat, p_lng: i.lng, p_district: i.district, p_address: i.address, p_scheduled_at: i.scheduledAt });
      draft.current = null; return id;
    } finally { lock.current = false; setBusy(false); }
  }
  return { submit, busy };
}
