import { router } from 'expo-router';
import { View } from 'react-native';
import { formatRupiah, formatTime } from '@/lib/format';
import { userStatus } from '@/lib/orderStatus';
import { useSession } from '@/lib/session';
import { ask, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Order } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, H1, ListState, Row, Screen, T } from '@/ui';
export default function Riwayat() {
  const uid = useSession().session?.user.id;
  const { data, state, reload } = useLoad(() => uid ? ask<Order[]>(supabase.from('orders').select('*').eq('provider_id', uid).order('created_at', { ascending: false }).limit(50)) : Promise.resolve([]), [uid]);
  return <Screen back={false}><H1>Pekerjaan</H1><ListState state={state} empty={!data?.length} emptyText="Belum ada pekerjaan. Nyalakan Siap begawe untuk menerima pesanan." onRetry={reload}>{data?.map((o) => <Card key={o.id} label={o.title} onPress={() => router.push(`/pekerjaan/${o.id}`)}><Row><View style={{ flex: 1 }}><T s={13.5} w={700} c={C.green}>{userStatus(o.status)}</T><T s={16} w={700}>{o.title}</T><T s={14} c={C.muted}>{formatTime(o.scheduled_at ?? o.created_at)}</T></View><T w={700}>{formatRupiah(o.provider_net)}</T></Row></Card>)}</ListState></Screen>;
}
