import { useState } from 'react';
import { Image, View } from 'react-native';
import { toAppError } from '@/lib/errors';
import { formatRupiah, formatTime } from '@/lib/format';
import { ask, people, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Provider } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, ErrorText, Field, H1, KV, LinkButton, ListState, PrimaryButton, Row, T } from '@/ui';

type Docs = { ktp_url: string; selfie_url: string };
export default function Verifikasi() {
  const { data, state, reload } = useLoad(async () => {
    const list = await ask<Provider[]>(supabase.from('providers').select('*').eq('verification', 'pending').order('submitted_at').limit(50)), ids = list.map((p) => p.user_id);
    const [who, prices] = await Promise.all([people(ids), ids.length ? ask<{ provider_id: string; price: number; service: { name: string } }[]>(supabase.from('provider_prices').select('provider_id, price, service:services(name)').in('provider_id', ids).eq('active', true)) : []]);
    return list.map((p) => ({ ...p, name: who[p.user_id]?.full_name ?? '', prices: prices.filter((x) => x.provider_id === p.user_id) }));
  }, []);
  return <><H1>Verifikasi penyedia</H1><T c={C.muted}>{data?.length ?? 0} orang menunggu. Yang paling lama ada di atas.</T><ListState state={state} empty={!data?.length} emptyText="Tidak ada yang menunggu." onRetry={reload}>{data?.map((p) => <Satu key={p.user_id} p={p} done={reload} />)}</ListState></>;
}
export function Satu({ p, done }: { p: Provider & { name: string; prices: { price: number; service: { name: string } }[] }; done: () => void }) {
  const [docs, setDocs] = useState<Docs | null>(null), [no, setNo] = useState(false), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await f(); } catch (e) { setErr(toAppError(e).message); } finally { setBusy(false); } };
  const open = () => act(async () => { setDocs(await ask<Docs>(supabase.functions.invoke('kyc-link', { body: { user_id: p.user_id } }))); setTimeout(() => setDocs(null), 60000); });
  const review = (ok: boolean) => act(async () => { await rpc('review_provider', { p_user_id: p.user_id, p_approve: ok, p_reason: reason }); done(); });
  return <Card style={{ maxWidth: 620 }}><T s={19} w={800}>{p.name}</T><T s={14} c={C.muted}>Mendaftar {formatTime(p.submitted_at)}</T>{p.prices.map((x) => <KV key={x.service.name} k={x.service.name} v={formatRupiah(x.price)} />)}
    {docs ? <Row style={{ flexWrap: 'wrap' }}>{[['KTP', docs.ktp_url], ['Foto wajah', docs.selfie_url]].map(([n, u]) => <View key={n} style={{ gap: 6 }}><T w={700}>{n}</T><Image source={{ uri: u }} accessibilityLabel={n} resizeMode="contain" style={{ width: 270, height: 200, borderRadius: 14, backgroundColor: C.line }} /></View>)}</Row> : <><PrimaryButton tone="white" label="Lihat KTP dan foto wajah" busy={busy} onPress={open} /><T s={13} c={C.muted}>Setiap kali dibuka, nama admin dan waktunya dicatat. Foto tertutup lagi setelah 60 detik.</T></>}
    <ErrorText text={err} />
    {no ? <><Field label="Alasan, dibaca penyedia" value={reason} onChangeText={setReason} placeholder="Contoh: foto KTP buram, foto ulang di tempat terang" /><PrimaryButton tone="red" label="Tolak" disabled={!reason.trim()} busy={busy} onPress={() => review(false)} /><LinkButton label="Batal" onPress={() => setNo(false)} /></> : <Row><PrimaryButton style={{ flex: 1 }} label="Setujui" busy={busy} onPress={() => review(true)} /><PrimaryButton style={{ flex: 1 }} tone="white" label="Tolak dengan alasan" onPress={() => setNo(true)} /></Row>}</Card>;
}
