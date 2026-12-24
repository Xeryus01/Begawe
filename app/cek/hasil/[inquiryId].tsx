import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { formatRupiah } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ask, avatarUrl, people, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Offer } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Avatar, Card, H1, ListState, Row, Screen, T } from '@/ui';

export type Reply = { thread: string; name: string; photo: string | null; offer: Offer | null };
// Harga pengerjaan dari yang termurah, lalu yang perlu datang mengecek, lalu yang belum menjawab.
export const sortReplies = (r: Reply[]) => { const rank = (x: Reply) => !x.offer ? 2 : x.offer.is_visit ? 1 : 0; return [...r].sort((a, b) => rank(a) - rank(b) || (a.offer?.amount ?? 0) - (b.offer?.amount ?? 0)); };
export default function Hasil() {
  const { inquiryId } = useLocalSearchParams<{ inquiryId: string }>(), { session } = useSession();
  const { data, state, reload } = useLoad(async () => {
    const i = await ask<{ status: string; symptom: { label: string }; threads: { id: string; provider_id: string; order_id: string | null; offers: Offer[] }[] }>(supabase.from('inquiries').select('status, symptom:symptoms(label), threads(id, provider_id, order_id, offers(*))').eq('id', inquiryId).single());
    const who = await people(i.threads.map((t) => t.provider_id));
    return { label: i.symptom.label, order: i.threads.find((t) => t.order_id)?.order_id ?? null, list: sortReplies(i.threads.map((t) => ({ thread: t.id, name: who[t.provider_id]?.full_name ?? 'Penyedia', photo: avatarUrl(who[t.provider_id]?.photo_path), offer: t.offers.find((o) => o.status === 'sent') ?? null }))) };
  }, [inquiryId, session?.user.id]);
  useEffect(() => { if (data?.order) router.replace(`/pesanan/${data.order}`); }, [data?.order]);
  // shortcut: dibaca ulang tiap 15 detik, ganti dengan siaran realtime bila penggunanya ribuan.
  useEffect(() => { const t = setInterval(() => void reload(), 15000); return () => clearInterval(t); }, [reload]);
  const n = data?.list.filter((x) => x.offer).length ?? 0;
  return (
    <Screen title={data?.label ?? 'Hasil cek'}>
      <ListState state={state} emptyText="" onRetry={reload}>
        <H1>{n ? `${n} penyedia sudah menjawab` : 'Menunggu harga'}</H1>
        <T c={C.muted}>{n ? 'Buka untuk bertanya atau memilih. Harga lain tertutup setelah Anda memilih satu.' : 'Anda boleh menutup app. Kami kabari begitu harga masuk.'}</T>
        {data?.list.map((x) => <Card key={x.thread} on={!!x.offer && x === data.list[0]} label={x.name} onPress={() => router.push(`/thread/${x.thread}`)}><Row><Avatar uri={x.photo} name={x.name} /><View style={{ flex: 1 }}><T s={16} w={700}>{x.name}</T><T s={14} c={C.muted}>{!x.offer ? 'Belum menjawab' : x.offer.is_visit ? 'Perlu dicek langsung' : x.offer.note || 'Harga pengerjaan'}</T></View>{x.offer ? <View style={{ alignItems: 'flex-end' }}>{x.offer.is_visit ? <T s={13} w={600} c={C.muted}>Biaya cek</T> : null}<T s={18} w={800}>{formatRupiah(x.offer.amount)}</T></View> : null}</Row></Card>)}
        <T s={14} c={C.muted}>Kalau kondisi di lokasi berbeda, biaya tambahan harus Anda setujui dulu.</T>
      </ListState>
    </Screen>
  );
}
