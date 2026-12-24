import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { toAppError } from '@/lib/errors';
import { formatRupiah, formatTime } from '@/lib/format';
import { getOrderLocation } from '@/lib/location';
import { isOver, userStatus } from '@/lib/orderStatus';
import { useSession } from '@/lib/session';
import { ask, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Order, Provider } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { useTopic } from '@/lib/useTopic';
import { Card, ErrorText, H1, LinkButton, ListState, PrimaryButton, Row, Screen, T } from '@/ui';
import { Power, Right } from '@/ui/icons';

const today = () => new Date(Math.floor((Date.now() + 7 * 36e5) / 864e5) * 864e5 - 7 * 36e5).toISOString();
export default function Kerja() {
  const { session, ready } = useSession(), uid = session?.user.id;
  const { data, state, reload } = useLoad(async () => {
    if (!uid) return null;
    const me = await ask<Provider | null>(supabase.from('providers').select('*').eq('user_id', uid).maybeSingle());
    if (me?.verification !== 'approved') return { me, orders: [], checks: [] };
    const [orders, checks] = await Promise.all([
      ask<Order[]>(supabase.from('orders').select('*').eq('provider_id', uid).or(`status.in.(awaiting_provider,awaiting_payment,scheduled,on_the_way,arrived,awaiting_confirmation,disputed),status_since.gte.${today()}`).order('created_at', { ascending: false }).limit(50)),
      ask<{ id: string; inquiry: { status: string; district: string; symptom: { label: string } }; offers: { status: string }[] }[]>(supabase.from('threads').select('id, inquiry:inquiries!inner(status, district, symptom:symptoms(label)), offers(status)').eq('provider_id', uid).eq('kind', 'check').eq('inquiry.status', 'open').order('created_at', { ascending: false }).limit(20)),
    ]);
    return { me, orders, checks: checks.filter((c) => !c.offers.length) };
  }, [uid]);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  useTopic(uid ? `user:${uid}` : null, () => void reload());
  const client = () => { void AsyncStorage.setItem('begawe.role', 'client'); router.replace('/beranda'); };
  const me = data?.me, on = !!me?.is_ready;
  async function toggle() {
    setBusy(true); setErr(null);
    try { const p = on ? null : await getOrderLocation(); await rpc('set_ready', { p_ready: !on, ...(p?.kind === 'gps' ? { p_lat: p.lat, p_lng: p.lng } : {}) }); await reload(); }
    catch (e) { setErr(toAppError(e).message); } finally { setBusy(false); }
  }
  if (ready && !uid) return <Screen back={false}><H1>{'Terima pesanan\ndi sekitar Anda'}</H1><T s={16} c={C.muted}>Tentukan harga sendiri. Komisi hanya diambil dari pesanan yang selesai.</T><PrimaryButton label="Masuk untuk mendaftar" onPress={() => router.push('/masuk')} /><LinkButton label="Saya mau mencari jasa" onPress={client} /></Screen>;
  if (state !== 'ok' || !data) return <Screen back={false}><ListState state={state} emptyText="" onRetry={reload} /></Screen>;
  if (!me || me.verification === 'rejected') return <Screen back={false}><H1>{me ? 'Perlu diperbaiki' : 'Terima pesanan\ndi sekitar Anda'}</H1><T s={16} c={C.muted}>{me?.reject_reason ?? 'Siapkan KTP. Pendaftaran sekitar 5 menit.'}</T><PrimaryButton label={me ? 'Perbaiki pendaftaran' : 'Daftar, gratis'} onPress={() => router.push('/penyedia/daftar')} /><LinkButton label="Saya mau mencari jasa" onPress={client} /></Screen>;
  if (me.verification === 'pending') return <Screen back={false}><H1>Sedang diperiksa</H1><T s={16} c={C.muted}>Admin sedang memeriksa data Anda. Kami kabari begitu disetujui.</T><LinkButton label="Lihat lagi" onPress={reload} /><LinkButton label="Saya mau mencari jasa" onPress={client} /></Screen>;
  const fresh = data.orders.filter((o) => o.status === 'awaiting_provider'), jobs = data.orders.filter((o) => o.status !== 'awaiting_provider' && !isOver(o.status)), done = data.orders.filter((o) => o.status === 'completed' && o.status_since >= today());
  return (
    <Screen back={false}>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: on, busy }} accessibilityLabel="Siap begawe" disabled={busy} onPress={toggle} style={{ borderRadius: 34, paddingVertical: 34, alignItems: 'center', gap: 12, backgroundColor: on ? C.green : C.line, opacity: busy ? 0.6 : 1 }}><Power size={64} color={on ? C.white : C.ink} weight="bold" /><T s={30} w={800} c={on ? C.white : C.ink}>{on ? 'Siap begawe' : 'Istirahat'}</T><T w={600} c={on ? '#E3F3EF' : C.muted}>{on ? 'Tekan untuk istirahat' : 'Tekan untuk menerima pesanan'}</T></Pressable>
      <ErrorText text={err} />
      {fresh.map((o) => <Card key={o.id} style={{ backgroundColor: C.amber }} label={`Pesanan baru, ${o.title}`} onPress={() => router.push(`/pekerjaan/${o.id}`)}><Row><View style={{ flex: 1 }}><T s={17} w={800}>Pesanan baru</T><T s={14.5} w={600}>{o.title}{o.district ? `, ${o.district}` : ''}</T></View><Right size={20} color={C.ink} /></Row></Card>)}
      {data.checks.map((c) => <Card key={c.id} label="Minta cek harga" onPress={() => router.push(`/thread/${c.id}`)}><Row><View style={{ flex: 1 }}><T s={16} w={700}>Minta cek harga</T><T s={14} c={C.muted}>{c.inquiry.symptom.label}{c.inquiry.district ? `, ${c.inquiry.district}` : ''}</T></View><Right size={20} color={C.muted} /></Row></Card>)}
      {jobs.map((o) => <Card key={o.id} label={o.title} onPress={() => router.push(`/pekerjaan/${o.id}`)}><Row><View style={{ flex: 1 }}><T s={13.5} w={700} c={C.green}>{o.status === 'awaiting_payment' ? 'Menunggu dibayar' : o.status === 'awaiting_confirmation' ? 'Menunggu client' : userStatus(o.status)}</T><T s={16} w={700}>{o.title}</T><T s={14} c={C.muted}>{o.scheduled_at ? formatTime(o.scheduled_at) : 'Sekarang'}</T></View><Right size={20} color={C.muted} /></Row></Card>)}
      <Card><T w={600} c={C.muted}>Pendapatan hari ini</T><T s={30} w={800}>{formatRupiah(done.reduce((n, o) => n + o.provider_net, 0))}</T><T s={14} c={C.muted}>Bersih, dari {done.length} pesanan</T></Card>
      <LinkButton label="Saya mau mencari jasa" onPress={client} />
    </Screen>
  );
}
