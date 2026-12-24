import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import type { ChatItem } from '@/features/chat/outbox';
import { useThread } from '@/features/chat/useThread';
import { APP_NAME } from '@/lib/brand';
import { containsContact } from '@/lib/contact';
import { toAppError } from '@/lib/errors';
import { formatHour, formatRupiah } from '@/lib/format';
import { takePhoto } from '@/lib/image';
import { usePlace } from '@/lib/location';
import { useSession } from '@/lib/session';
import { ask, people, rpc, supabase } from '@/lib/supabase';
import { C, F } from '@/lib/theme';
import type { Offer, OrderStatus, Thread } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, Chip, ConfirmButton, ErrorText, Field, IconButton, KV, LinkButton, ListState, Photo, PriceStepper, PrimaryButton, Row, Screen, T } from '@/ui';
import { Camera, Send } from '@/ui/icons';

type Info = Thread & { offers: Offer[]; inquiry: { photo_paths: string[]; status: string; district: string; symptom: { label: string } } | null; order: { id: string; status: OrderStatus; title: string } | null };
const TANYA = ['Sejak kapan masalahnya?', 'Pernah diperbaiki sebelumnya?', 'Bisa kirim satu foto lagi dari dekat?'];
type Line = { type: 'chat'; at: string; id: string; chat: ChatItem } | { type: 'offer'; at: string; id: string; offer: Offer };

export default function Percakapan() {
  const { id } = useLocalSearchParams<{ id: string }>(), { session, ready } = useSession();
  if (!session) return <Screen title="Percakapan"><ListState state={ready ? 'ok' : 'loading'} empty emptyText="Masuk untuk membuka percakapan ini." onRetry={() => {}} />{ready ? <PrimaryButton label="Masuk" onPress={() => router.push('/masuk')} /> : null}</Screen>;
  return <Isi id={id} me={session.user.id} />;
}
function Isi({ id, me }: { id: string; me: string }) {
  const info = useLoad(async () => {
    const t = await ask<Info>(supabase.from('threads').select('*, offers(*), inquiry:inquiries(photo_paths, status, district, symptom:symptoms(label)), order:orders(id, status, title)').eq('id', id).single());
    const other = me === t.client_id ? t.provider_id : t.client_id, { commission_percent: percent } = await ask<{ commission_percent: number }>(supabase.from('app_settings').select('commission_percent').single());
    return { t, percent, name: t.kind === 'help' && me === t.client_id ? `Bantuan ${APP_NAME}` : (await people([other]))[other ?? '']?.full_name || 'Percakapan' };
  }, [id, me]);
  const chat = useThread(id, me, info.reload), place = usePlace();
  const [text, setText] = useState(''), [warn, setWarn] = useState(false), [price, setPrice] = useState<number | null>(null), [note, setNote] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const orderId = useRef(randomUUID()), t = info.data?.t;
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await f(); } catch (e) { setErr(toAppError(e).message); } finally { await info.reload(); setBusy(false); } };
  const kirim = (force = false) => { const b = text.trim(); if (!b) return; if (!force && containsContact(b)) return setWarn(true); chat.send({ body: b }); setText(''); setWarn(false); };
  const foto = async () => { try { const uri = await takePhoto(); if (uri) chat.send({ photoUri: uri }); } catch (e) { setErr(toAppError(e).message); } };
  if (!t) return <Screen title="Percakapan"><ListState state={info.state} emptyText="" onRetry={info.reload} /></Screen>;

  const provider = me === t.provider_id, client = me === t.client_id;
  const kind = provider && t.kind !== 'help' ? (t.inquiry?.status === 'open' ? 'check' : t.order?.status === 'arrived' ? 'extra' : null) : null;
  const terima = (o: Offer) => { if (!place?.address.trim()) return router.push('/lokasi'); void act(async () => router.replace(`/pesanan/${await rpc<string>('accept_offer', { p_offer_id: o.id, p_order_id: orderId.current, p_address: place.address })}`)); };
  const lines: Line[] = [...chat.items.map((c) => ({ type: 'chat' as const, at: c.created_at, id: c.id, chat: c })), ...t.offers.map((o) => ({ type: 'offer' as const, at: o.created_at, id: o.id, offer: o }))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const line = ({ item }: { item: Line }) => {
    if (item.type === 'offer') { const o = item.offer; return <Card style={{ alignSelf: provider ? 'flex-end' : 'flex-start', width: 290, marginVertical: 5 }}>
      <Row><T s={14} w={700} c={C.muted} style={{ flex: 1 }}>{o.kind === 'extra' ? 'Biaya tambahan' : o.is_visit ? 'Perlu dicek langsung' : 'Harga'}</T><Chip warn={o.status === 'sent'}>{{ sent: 'Baru', accepted: 'Disetujui', declined: 'Tidak dipakai' }[o.status]}</Chip></Row>
      <T s={25} w={800}>{formatRupiah(o.amount)}</T>{o.is_visit ? <T s={14} c={C.muted}>Biaya kunjungan cek. Harga pengerjaan diberikan setelah diperiksa.</T> : null}{o.note ? <T>{o.note}</T> : null}
      {client && o.status === 'sent' ? <><PrimaryButton label={o.kind === 'extra' ? 'Setuju' : 'Setuju dan pesan'} busy={busy} onPress={() => o.kind === 'extra' ? act(() => rpc('accept_offer', { p_offer_id: o.id })) : terima(o)} /><ConfirmButton label="Tidak setuju" ask="Tekan sekali lagi untuk menolak" onPress={() => act(() => rpc('decline_offer', { p_offer_id: o.id }))} /></> : null}</Card>; }
    const c = item.chat, w = c.mine ? C.white : C.ink;
    return <Pressable accessibilityRole={c.state === 'failed' ? 'button' : undefined} disabled={c.state !== 'failed'} onPress={() => chat.retry(c.id)} style={{ alignSelf: c.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', marginVertical: 4, borderRadius: 18, padding: 12, gap: 4, backgroundColor: c.state === 'failed' ? C.red : c.mine ? C.green : C.white }}>
      {c.photo_path || c.photoUri ? <Photo path={c.photo_path} uri={c.photoUri} label="Foto di percakapan" /> : null}{c.body ? <T s={15.5} c={w}>{c.body}</T> : null}
      <T s={12.5} w={600} c={c.mine ? '#E3F3EF' : C.muted} style={{ textAlign: 'right' }}>{formatHour(c.created_at)}{c.mine ? { sending: ', mengirim', sent: ', terkirim', failed: ', gagal. Tekan untuk kirim lagi' }[c.state] : ''}</T></Pressable>;
  };
  return (
    <Screen title={info.data!.name} scroll={false} footer={<>
      <ErrorText text={err} />
      {warn ? <Card style={{ backgroundColor: C.warn }}><T w={700} c={C.warnInk}>Pesan ini berisi nomor atau tautan.</T><T s={14} c={C.warnInk}>Kesepakatan di luar app tidak bisa kami lindungi: uang, bukti chat, dan bantuan admin.</T><Row><LinkButton label="Tetap kirim" onPress={() => kirim(true)} /><LinkButton label="Ubah pesan" c={C.ink} onPress={() => setWarn(false)} /></Row></Card> : null}
      {kind && price !== null ? <><T w={700}>{kind === 'extra' ? 'Biaya tambahan' : 'Harga Anda'}</T><PriceStepper value={price} onChange={setPrice} /><KV k="Anda terima bersih" v={formatRupiah(price - Math.round(price * info.data!.percent / 100))} /><Field label={kind === 'extra' ? 'Untuk apa?' : 'Catatan, boleh dikosongkan'} value={note} onChangeText={setNote} maxLength={300} /><PrimaryButton label="Kirim harga" busy={busy} disabled={price < 5000 || (kind === 'extra' && !note.trim())} onPress={() => act(async () => { await rpc('send_offer', { p_thread_id: id, p_kind: kind, p_amount: price, p_note: note }); setPrice(null); setNote(''); })} /><LinkButton label="Batal" c={C.muted} onPress={() => setPrice(null)} /></>
        : kind ? <Row gap={8}><PrimaryButton style={{ flex: 1 }} label={kind === 'extra' ? 'Tambah biaya' : 'Kirim harga'} onPress={() => setPrice(kind === 'extra' ? 25000 : 85000)} />{kind === 'check' ? <PrimaryButton tone="white" style={{ flex: 1 }} label="Perlu dicek langsung" busy={busy} onPress={() => act(() => rpc('mark_needs_visit', { p_thread_id: id }))} /> : null}</Row> : null}
      {kind === 'check' && price === null ? <Row gap={8} style={{ flexWrap: 'wrap' }}>{TANYA.map((q) => <Pressable key={q} accessibilityRole="button" onPress={() => chat.send({ body: q })} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 14, backgroundColor: C.tint }}><T s={13.5} w={700} c={C.deep}>{q}</T></Pressable>)}</Row> : null}
      <Row gap={8}><IconButton label="Kirim foto" icon={<Camera size={23} color={C.ink} />} onPress={foto} /><TextInput accessibilityLabel="Tulis pesan" placeholder="Tulis pesan" placeholderTextColor={C.muted} multiline maxLength={2000} value={text} onChangeText={setText} style={{ flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 18, backgroundColor: C.bg, paddingHorizontal: 15, paddingVertical: 12, fontFamily: F[500], fontSize: 16, color: C.ink }} /><IconButton solid label="Kirim" icon={<Send size={22} color={C.white} weight="fill" />} onPress={() => kirim()} /></Row></>}>
      {t.order ? <View style={{ paddingHorizontal: 20 }}><LinkButton label={`${t.order.title}, lihat pesanan`} onPress={() => router.push(`/${provider ? 'pekerjaan' : 'pesanan'}/${t.order!.id}`)} /></View> : null}
      {t.kind === 'help' ? <T s={14} c={C.muted} style={{ paddingHorizontal: 20, paddingTop: 10 }}>Tulis kendala Anda. Admin membalas di sini.</T> : null}
      {t.inquiry ? <View style={{ paddingHorizontal: 20, paddingTop: 10, gap: 8 }}><T w={700}>{t.inquiry.symptom.label}{t.inquiry.district ? `, ${t.inquiry.district}` : ''}</T><Row gap={8}>{t.inquiry.photo_paths.slice(0, 4).map((p) => <Photo key={p} path={p} label="Foto masalah" style={{ width: 76, height: 76 }} />)}</Row></View> : null}
      <ListState state={chat.state} emptyText="" onRetry={chat.refresh}><FlatList inverted data={lines} keyExtractor={(l) => l.id} renderItem={line} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled" /></ListState>
    </Screen>
  );
}
