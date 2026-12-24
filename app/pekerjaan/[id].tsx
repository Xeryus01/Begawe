import { randomUUID } from 'expo-crypto';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { startSharing, stopSharing } from '@/features/tracking/shareLocation';
import { toAppError } from '@/lib/errors';
import { formatRupiah, formatTime } from '@/lib/format';
import { takePhoto, upload } from '@/lib/image';
import { getOrderLocation } from '@/lib/location';
import { isOver, providerAction, userStatus } from '@/lib/orderStatus';
import { useSession } from '@/lib/session';
import { ask, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { useLoad } from '@/lib/useLoad';
import { useTopic } from '@/lib/useTopic';
import { Card, ConfirmButton, ErrorText, H1, KV, LinkButton, ListState, Photo, PrimaryButton, Row, Screen, T } from '@/ui';
import { Pin } from '@/ui/icons';
import { TrackMap } from '@/ui/Maps';
import { loadOrder, Stars } from '../pesanan/[id]';

const TAHAP = ['Berangkat', 'Tiba di lokasi', 'Foto hasil dan selesai'];
export default function Pekerjaan() {
  const { id } = useLocalSearchParams<{ id: string }>(), me = useSession().session?.user.id;
  const { data, state, reload } = useLoad(async () => {
    if (!me) return null;
    const x = await loadOrder(id, me);
    const [address] = await ask<{ address: string; note: string }[]>(supabase.from('order_addresses').select('address, note').eq('order_id', id));
    return { ...x, address };
  }, [id, me]);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [share, setShare] = useState<'on' | 'denied' | null>(null), [stars, setStars] = useState(5), photo = useRef<{ uri: string; name: string } | null>(null);
  useTopic(me ? `user:${me}` : null, (_, p) => { if (!p.id || p.id === id) void reload(); });
  const o = data?.o, going = o?.status === 'on_the_way' && o.provider_id === me;
  // Termasuk saat app dibuka lagi di tengah jalan.
  useEffect(() => { if (going) void startSharing(id).then(setShare); else if (o) void stopSharing(id); }, [going, !!o, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await f(); } catch (e) { setErr(toAppError(e).message); } finally { await reload(); setBusy(false); } };
  if (!me || !o || !data) return <Screen title="Pekerjaan"><ListState state={me ? state : 'ok'} empty={!me} emptyText="Masuk untuk melihat pekerjaan ini." onRetry={reload} /></Screen>;
  if (o.client_id === me) return <Redirect href={`/pesanan/${id}`} />;

  const next = providerAction(o.status), step = { scheduled: 0, on_the_way: 1, arrived: 2, awaiting_confirmation: 3, completed: 3 }[o.status as 'scheduled'];
  const maju = () => act(async () => {
    if (next?.needsPhoto) {
      // Foto disimpan di memori: kalau unggahan gagal, tekan lagi tanpa memotret ulang.
      if (!photo.current) { const uri = await takePhoto(); if (!uri) return; photo.current = { uri, name: randomUUID() }; }
      await rpc('advance_order', { p_order_id: id, p_from: o.status, p_photo_path: await upload('attachments', photo.current.uri, photo.current.name) }); photo.current = null; return;
    }
    const p = await getOrderLocation();
    await rpc('advance_order', { p_order_id: id, p_from: o.status, ...(p.kind === 'gps' ? { p_lat: p.lat, p_lng: p.lng } : {}) });
  });
  if (o.status === 'awaiting_provider') return (
    <Screen title="Pesanan baru" footer={<><PrimaryButton label="Terima" busy={busy} onPress={() => act(() => rpc('respond_order', { p_order_id: id, p_accept: true }))} /><LinkButton label="Lewati" c={C.muted} onPress={async () => { await act(() => rpc('respond_order', { p_order_id: id, p_accept: false })); router.replace('/penyedia'); }} /></>}>
      <H1>{o.title}</H1><T s={16} c={C.muted}>{o.scheduled_at ? formatTime(o.scheduled_at) : 'Sekarang'}{o.district ? `, ${o.district}` : ''}</T><ErrorText text={err} />
      <Card><T w={600} c={C.muted}>Anda terima bersih</T><T s={44} w={800}>{formatRupiah(o.provider_net)}</T><T s={14} c={C.muted}>Harga {formatRupiah(o.price)}, dikurangi komisi Begawe {formatRupiah(o.commission)}</T></Card>
      <T s={14} w={600} c={C.muted}>Alamat lengkap terbuka setelah client membayar. Jawab dalam 10 menit.</T>
    </Screen>
  );
  return (
    <Screen title={o.title} footer={next ? <><ErrorText text={err} /><PrimaryButton big label={next.label} busy={busy} onPress={maju} /><T s={14} w={600} c={C.muted} style={{ textAlign: 'center' }}>{o.status === 'scheduled' ? 'Client melihat lokasi Anda setelah Anda berangkat.' : going ? (share === 'denied' ? 'Izin lokasi mati, jadi client tidak bisa memantau.' : 'Client melihat lokasi Anda sampai Anda tiba.') : 'Lokasi Anda sudah tidak dibagikan.'}</T></> : undefined}>
      {data.to && step < 2 ? <View style={{ marginHorizontal: -20, marginTop: -4 }}><TrackMap from={null} to={data.to} height={170} /></View> : null}
      {o.status === 'awaiting_payment' ? <><H1>Menunggu client membayar</H1><T c={C.muted}>Alamat terbuka begitu dibayar. Kami kabari Anda.</T></> : null}
      {o.status === 'awaiting_confirmation' ? <><H1>Menunggu client memeriksa</H1><T c={C.muted}>Tanpa jawaban, pesanan selesai otomatis setelah 48 jam.</T></> : null}
      {isOver(o.status) || o.status === 'disputed' ? <H1>{o.status === 'completed' ? 'Pekerjaan selesai' : userStatus(o.status)}</H1> : null}
      {next ? null : <ErrorText text={err} />}
      <Card><Row style={{ alignItems: 'flex-start' }}><Pin size={24} color={C.green} /><View style={{ flex: 1 }}><T s={16.5} w={700}>{data.name}{o.district ? `, ${o.district}` : ''}</T><T c={C.muted}>{data.address?.address ?? 'Alamat tertutup'}</T></View></Row>
        <Row gap={8}>{data.to && step < 3 ? <PrimaryButton tone="white" style={{ flex: 1 }} label="Google Maps" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${data.to!.lat},${data.to!.lng}`)} /> : null}{data.thread ? <PrimaryButton tone="white" style={{ flex: 1 }} label="Chat" onPress={() => router.push(`/thread/${data.thread}`)} /> : null}</Row></Card>
      {step !== undefined ? <Card>{TAHAP.map((n, i) => <Row key={n} style={{ minHeight: 40 }}><View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: i <= step ? C.green : '#9BB0AA', backgroundColor: i < step ? C.green : C.white, alignItems: 'center', justifyContent: 'center' }}><T w={800} c={i < step ? C.white : C.ink}>{i + 1}</T></View><T s={16.5} w={700} style={{ flex: 1 }} c={i <= step ? C.ink : C.muted}>{n}</T><T s={14} w={600} c={C.muted}>{i < step ? 'Beres' : i === step ? 'Berikutnya' : ''}</T></Row>)}</Card> : null}
      <Card><KV strong k="Anda terima bersih" v={formatRupiah(o.provider_net)} />{data.extra ? <T s={14} c={C.muted}>Biaya tambahan {formatRupiah(data.extra.amount)} menunggu persetujuan client.</T> : null}</Card>
      {o.proof_photo_path ? <Photo path={o.proof_photo_path} label="Foto hasil pekerjaan" style={{ width: '100%', height: 220 }} /> : null}
      {o.status === 'arrived' && data.thread ? <LinkButton label="Ada pekerjaan tambahan?" onPress={() => router.push(`/thread/${data.thread}`)} /> : null}
      {o.status === 'completed' && !data.reviewed ? <Card><T w={700} style={{ textAlign: 'center' }}>Bagaimana client ini?</T><Stars value={stars} onPick={setStars} /><PrimaryButton label="Kirim bintang" busy={busy} onPress={() => act(() => rpc('submit_review', { p_order_id: id, p_stars: stars }))} /></Card> : null}
      {['awaiting_payment', 'scheduled', 'on_the_way'].includes(o.status) ? <ConfirmButton label="Batalkan pekerjaan" ask="Tekan sekali lagi untuk membatalkan" onPress={() => act(() => rpc('cancel_order', { p_order_id: id }))} /> : null}
    </Screen>
  );
}
