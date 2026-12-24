import { router } from 'expo-router';
import { View } from 'react-native';
import { formatRupiah, formatTime } from '@/lib/format';
import { isOver, userStatus } from '@/lib/orderStatus';
import { useSession } from '@/lib/session';
import { ask, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Order, OrderStatus } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { useTopic } from '@/lib/useTopic';
import { Card, H1, ListState, PrimaryButton, Row, Screen, T } from '@/ui';

const NEXT: Partial<Record<OrderStatus, string>> = { awaiting_payment: 'Bayar', awaiting_confirmation: 'Cek hasil', on_the_way: 'Pantau' };
export default function Pesanan() {
  const { session, ready } = useSession(), uid = session?.user.id;
  const { data, state, reload } = useLoad(async () => {
    if (!uid) return { orders: [], checks: [] };
    const [orders, checks] = await Promise.all([
      ask<Order[]>(supabase.from('orders').select('*').eq('client_id', uid).order('created_at', { ascending: false }).limit(50)),
      ask<{ id: string; created_at: string; symptom: { label: string }; threads: { offers: { status: string }[] }[] }[]>(supabase.from('inquiries').select('id, created_at, symptom:symptoms(label), threads(offers(status))').eq('client_id', uid).eq('status', 'open').order('created_at', { ascending: false }).limit(20)),
    ]);
    return { orders, checks };
  }, [uid]);
  useTopic(uid ? `user:${uid}` : null, () => void reload());
  if (ready && !uid) return <Screen back={false} title="Pesanan"><Card><T>Masuk untuk melihat pesanan Anda.</T><PrimaryButton label="Masuk" onPress={() => router.push('/masuk')} /></Card></Screen>;
  const live = data?.orders.filter((o) => !isOver(o.status)) ?? [], over = data?.orders.filter((o) => isOver(o.status)) ?? [];
  live.sort((a, b) => Number(!!NEXT[b.status]) - Number(!!NEXT[a.status]));
  const line = (o: Order) => <Card key={o.id} on={o.status === 'awaiting_payment' || o.status === 'awaiting_confirmation'} label={`${o.title}, ${userStatus(o.status)}`} onPress={() => router.push(`/pesanan/${o.id}`)}><Row><View style={{ flex: 1 }}><T s={13.5} w={700} c={isOver(o.status) ? C.muted : C.green}>{userStatus(o.status)}</T><T s={16} w={700}>{o.title}</T><T s={14} c={C.muted}>{formatRupiah(o.price)}, {formatTime(o.scheduled_at ?? o.created_at)}</T></View><T w={700} c={C.green}>{NEXT[o.status] ?? 'Lihat'}</T></Row></Card>;
  return (
    <Screen back={false}>
      <H1>Pesanan</H1>
      <ListState state={state} empty={!data?.orders.length && !data?.checks.length} emptyText="Belum ada pesanan. Pilih jasa di Beranda untuk memulai." onRetry={reload}>
        {live.length || data?.checks.length ? <T s={16} w={700}>Sedang berjalan</T> : null}
        {data?.checks.map((c) => { const n = c.threads.flatMap((t) => t.offers).filter((o) => o.status === 'sent').length; return <Card key={c.id} on={n > 0} label={`Cek harga ${c.symptom.label}`} onPress={() => router.push(`/cek/hasil/${c.id}`)}><Row><View style={{ flex: 1 }}><T s={13.5} w={700} c={C.green}>{n ? 'Harga sudah masuk' : 'Menunggu harga'}</T><T s={16} w={700}>{c.symptom.label}</T><T s={14} c={C.muted}>{n} penyedia menjawab</T></View><T w={700} c={C.green}>{n ? 'Pilih' : 'Lihat'}</T></Row></Card>; })}
        {live.map(line)}{over.length ? <T s={16} w={700}>Riwayat</T> : null}{over.map(line)}
      </ListState>
    </Screen>
  );
}
