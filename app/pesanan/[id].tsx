import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ageText, eta } from '@/features/tracking/eta';
import { useTracking } from '@/features/tracking/useTracking';
import { toAppError } from '@/lib/errors';
import { formatHour, formatRupiah, formatTime } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ask, avatarUrl, people, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { LatLng, Offer, Order } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { useTopic } from '@/lib/useTopic';
import { Avatar, Card, ConfirmButton, ErrorText, Field, H1, IconButton, KV, LinkButton, ListState, Photo, PrimaryButton, Row, Screen, T } from '@/ui';
import { Chat, Star } from '@/ui/icons';
import { TrackMap } from '@/ui/Maps';

type Full = { o: Order; name: string; photo: string | null; thread: string | null; extra: Offer | null; reviewed: boolean; to: LatLng | null; category: string | null };
export async function loadOrder(id: string, me: string): Promise<Full> {
  const row = await ask<Order & { service: { category_id: string } | null; threads: { id: string; offers: Offer[] }[] | { id: string; offers: Offer[] } | null; reviews: { author_id: string }[] }>(
    supabase.from('orders').select('*, service:services(category_id), threads!threads_order_id_fkey(id, offers(*)), reviews(author_id)').eq('id', id).single());
  const { service, threads, reviews, ...o } = row, t = Array.isArray(threads) ? threads[0] : threads, other = me === o.client_id ? o.provider_id : o.client_id;
  const who = (await people([other]))[other ?? ''];
  const [to] = await rpc<LatLng[]>('order_point', { p_order_id: id }).catch(() => []);
  return { o, name: who?.full_name || (me === o.client_id ? 'Penyedia' : 'Client'), photo: avatarUrl(who?.photo_path), thread: t?.id ?? null, extra: t?.offers.find((x) => x.kind === 'extra' && x.status === 'sent') ?? null, reviewed: reviews.some((r) => r.author_id === me), to: to ?? null, category: service?.category_id ?? null };
}
export const Stars = ({ value, onPick }: { value: number; onPick: (n: number) => void }) => <Row gap={4} style={{ justifyContent: 'center' }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} bintang`} accessibilityState={{ selected: n === value }} onPress={() => onPick(n)} style={{ padding: 6 }}><Star size={46} color={n <= value ? '#F0A800' : '#9BB0AA'} weight={n <= value ? 'fill' : 'regular'} /></Pressable>)}</Row>;

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>(), { session } = useSession(), me = session?.user.id;
  const { data, state, reload } = useLoad(() => me ? loadOrder(id, me) : Promise.resolve(null), [id, me]);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [stars, setStars] = useState(5), [body, setBody] = useState(''), [problem, setProblem] = useState<string | null>(null), [, tick] = useState(0);
  useTopic(me ? `user:${me}` : null, (_, p) => { if (!p.id || p.id === id) void reload(); });
  const o = data?.o, track = useTracking(id, o?.status === 'on_the_way');
  useEffect(() => { if (o?.status !== 'awaiting_provider') return; const t = setInterval(() => tick((n) => n + 1), 10000); return () => clearInterval(t); }, [o?.status]);
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await f(); } catch (e) { setErr(toAppError(e).message); } finally { await reload(); setBusy(false); } };
  if (!me || !o || !data) return <Screen title="Pesanan"><ListState state={me ? state : 'ok'} empty={!me} emptyText="Masuk untuk melihat pesanan ini." onRetry={reload} /></Screen>;
  if (me === o.provider_id) return <Redirect href={`/pekerjaan/${id}`} />;

  const left = Math.max(0, 10 - Math.floor((Date.now() - Date.parse(o.status_since)) / 60000));
  const live = o.status === 'on_the_way' && track.point, e = live && track.route ? eta(track.point!, track.route) : null, stale = track.ageSeconds > 300;
  const title = {
    awaiting_provider: o.provider_id ? `Menunggu ${data.name}` : 'Pilih penyedia lain', awaiting_payment: `${data.name} siap datang`, scheduled: o.scheduled_at ? `Dijadwalkan ${formatTime(o.scheduled_at)}` : `${data.name} segera berangkat`,
    on_the_way: e && !stale ? `Tiba ± ${e.minutes} menit lagi` : `${data.name} di jalan`, arrived: 'Sedang dikerjakan', awaiting_confirmation: 'Sudah selesai.\nHasilnya sesuai?', completed: 'Pesanan selesai', cancelled: 'Pesanan dibatalkan', expired: 'Waktu bayar habis', disputed: 'Admin sedang membantu',
  }[o.status];
  const sub = {
    awaiting_provider: o.provider_id ? `Jawaban paling lama ${left} menit lagi. Anda boleh menutup app, kami kabari begitu ada jawaban.` : 'Penyedia tadi sedang sibuk. Pesanan Anda masih tersimpan.', awaiting_payment: 'Bayar dalam 60 menit supaya jadwalnya tidak lepas.', scheduled: 'Anda bisa memantau posisinya begitu ia berangkat.',
    on_the_way: !live ? 'Posisinya tampil di peta begitu lokasinya diterima.' : stale ? 'Sudah lama tidak ada kabar lokasi. Coba tanya lewat chat.' : e ? `${data.name} di jalan, ${e.meters >= 1000 ? (e.meters / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(50, Math.round(e.meters / 50) * 50) + ' m'} lagi` : 'Menuju rumah Anda', arrived: `${data.name} sudah di lokasi.`, awaiting_confirmation: `Foto dari ${data.name}, pukul ${formatHour(o.status_since)}. Tanpa jawaban, pesanan dianggap sesuai setelah 48 jam.`,
    completed: 'Terima kasih sudah memesan.', cancelled: 'Tidak ada biaya yang diteruskan ke penyedia.', expired: 'Pesan lagi kapan saja dari Beranda.', disputed: 'Dana ditahan sampai ada keputusan. Buka chat untuk menambah keterangan.',
  }[o.status];
  const footer = {
    awaiting_provider: <>{o.provider_id ? null : <PrimaryButton label="Lihat penyedia lain" onPress={() => router.push({ pathname: '/pilih/[categoryId]', params: { categoryId: data.category!, service: o.service_id!, order: id } })} />}<ConfirmButton label="Batalkan pesanan" ask="Tekan sekali lagi untuk membatalkan" onPress={() => act(() => rpc('cancel_order', { p_order_id: id }))} /></>,
    awaiting_payment: <><PrimaryButton label={`Bayar ${formatRupiah(o.price)} (uji coba)`} busy={busy} onPress={() => act(() => rpc('simulate_payment', { p_order_id: id }))} /><ConfirmButton label="Batalkan pesanan" ask="Tekan sekali lagi untuk membatalkan" onPress={() => act(() => rpc('cancel_order', { p_order_id: id }))} /></>,
    awaiting_confirmation: <><PrimaryButton label="Sudah beres" busy={busy} onPress={() => act(() => rpc('confirm_order', { p_order_id: id }))} /><LinkButton label="Ada masalah" c={C.red} onPress={() => setProblem('')} /></>,
  }[o.status as 'awaiting_provider'];
  return (
    <Screen title={o.title} footer={problem === null ? footer : undefined}>
      {o.status === 'on_the_way' ? <View style={{ marginHorizontal: -20, marginTop: -4 }}><TrackMap from={track.point} to={data.to} line={e && !e.offRoute ? e.rest : undefined} />{live ? <View style={{ position: 'absolute', left: 20, bottom: 14, backgroundColor: C.white, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 7 }}><T s={13.5} w={700} c={track.ageSeconds > 60 ? C.warnInk : C.ink}>{track.ageSeconds > 60 ? '○' : '●'} {ageText(track.ageSeconds)}</T></View> : null}</View> : null}
      <H1>{title}</H1><T s={15.5} c={C.muted}>{sub}</T>
      <ErrorText text={err} />
      {data.extra ? <Card on><T w={700}>Biaya tambahan dari {data.name}</T><T s={25} w={800}>{formatRupiah(data.extra.amount)}</T>{data.extra.note ? <T>{data.extra.note}</T> : null}<T s={14} c={C.muted}>Pekerjaan ini hanya dilanjutkan bila Anda setuju.</T><PrimaryButton label="Setuju" busy={busy} onPress={() => act(() => rpc('accept_offer', { p_offer_id: data.extra!.id }))} /><LinkButton label="Tidak setuju" c={C.red} onPress={() => act(() => rpc('decline_offer', { p_offer_id: data.extra!.id }))} /></Card> : null}
      {o.proof_photo_path ? <Photo path={o.proof_photo_path} label="Foto hasil pekerjaan" style={{ width: '100%', height: 260 }} /> : null}
      {problem !== null ? <Card><Field label="Apa masalahnya?" value={problem} onChangeText={setProblem} multiline maxLength={1000} placeholder="Contoh: AC masih bocor" /><PrimaryButton label="Kirim ke admin" busy={busy} disabled={!problem.trim()} onPress={() => act(async () => { await rpc('report_problem', { p_order_id: id, p_reason: problem }); setProblem(null); })} /><LinkButton label="Kembali" c={C.muted} onPress={() => setProblem(null)} /></Card> : null}
      {o.status === 'completed' && !data.reviewed && o.provider_id ? <Card><T s={18} w={700} style={{ textAlign: 'center' }}>Bagaimana kerja {data.name}?</T><Stars value={stars} onPick={setStars} /><Field label="Cerita singkat, boleh dilewati" value={body} onChangeText={setBody} multiline maxLength={1000} /><PrimaryButton label="Kirim bintang" busy={busy} onPress={() => act(() => rpc('submit_review', { p_order_id: id, p_stars: stars, p_body: body }))} /></Card> : null}
      {o.provider_id ? <Card><Row><Avatar uri={data.photo} name={data.name} size={56} /><View style={{ flex: 1 }}><T s={17} w={700}>{data.name}</T><T s={13.5} w={700} c={C.deep}>Terverifikasi Begawe</T></View>{data.thread ? <IconButton solid label="Chat penyedia" icon={<Chat size={24} color={C.white} weight="fill" />} onPress={() => router.push(`/thread/${data.thread}`)} /> : null}</Row></Card> : null}
      <Card><KV k={o.title} v={formatRupiah(o.price)} /><KV k="Ongkos datang" v="Termasuk" /><KV strong k="Total akhir" v={formatRupiah(o.price)} /></Card>
      {o.status === 'arrived' && problem === null ? <LinkButton label="Ada masalah" c={C.red} onPress={() => setProblem('')} /> : null}
      {o.status === 'scheduled' || o.status === 'on_the_way' ? <ConfirmButton label="Batalkan pesanan" ask="Tekan sekali lagi untuk membatalkan" onPress={() => act(() => rpc('cancel_order', { p_order_id: id }))} /> : null}
    </Screen>
  );
}
