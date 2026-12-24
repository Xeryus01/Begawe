import { useState } from 'react';
import { formatRupiah, formatTime } from '@/lib/format';
import { userStatus } from '@/lib/orderStatus';
import { ask, people, rpc, supabase } from '@/lib/supabase';
import { toAppError } from '@/lib/errors';
import { C } from '@/lib/theme';
import type { Order } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, ConfirmButton, ErrorText, H1, ListState, T } from '@/ui';
export default function PesananAdmin() {
  const [err, setErr] = useState<string | null>(null);
  const { data, state, reload } = useLoad(async () => { const o = await ask<Order[]>(supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100)); return { o, who: await people(o.flatMap((x) => [x.client_id, x.provider_id])) }; }, []);
  const name = (id: string | null) => data?.who[id ?? '']?.full_name || 'Belum ada';
  return <><H1>Pesanan</H1><T c={C.muted}>100 pesanan terbaru.</T><ErrorText text={err} /><ListState state={state} empty={!data?.o.length} emptyText="Belum ada pesanan." onRetry={reload}>{data?.o.map((o) => <Card key={o.id} style={{ maxWidth: 620 }}><T s={13.5} w={700} c={C.green}>{userStatus(o.status)}</T><T s={17} w={700}>{o.title}, {formatRupiah(o.price)}</T><T s={14} c={C.muted}>Client {name(o.client_id)}. Penyedia {name(o.provider_id)}. {formatTime(o.created_at)}</T>{o.status === 'awaiting_payment' ? <ConfirmButton label="Tandai sudah dibayar (uji coba)" ask="Tekan sekali lagi untuk menandai" onPress={() => rpc('simulate_payment', { p_order_id: o.id }).then(reload, (e) => setErr(toAppError(e).message))} /> : null}</Card>)}</ListState></>;
}
