import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useCreateOrder } from '@/features/order/useCreateOrder';
import { AppError, toAppError } from '@/lib/errors';
import { formatDistance, formatRupiah, formatTime } from '@/lib/format';
import { describe, getOrderLocation, setPlace, usePlace } from '@/lib/location';
import { useSession } from '@/lib/session';
import { ask, avatarUrl, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Found, Service } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Avatar, Card, Chip, Choice, ErrorText, LinkButton, ListState, PrimaryButton, Rating, Row, Screen, T } from '@/ui';

const SORT = [{ id: 'recommended', label: 'Saran' }, { id: 'cheapest', label: 'Termurah' }, { id: 'nearest', label: 'Terdekat' }, { id: 'rating', label: 'Rating' }];
// Empat pilihan jam, supaya tidak perlu kalender: sekarang, lalu tiga jam kerja berikutnya.
export function slots(now = Date.now()): { id: string; label: string }[] {
  const out = [{ id: '', label: 'Sekarang' }], start = 7 * 36e5;
  for (let d = 0; out.length < 4; d++) for (const h of [9, 13, 16]) {
    const t = Math.floor((now + start) / 864e5) * 864e5 + d * 864e5 + h * 36e5 - start;
    if (t > now + 36e5 && out.length < 4) { const iso = new Date(t).toISOString(); out.push({ id: iso, label: formatTime(iso) }); }
  }
  return out;
}
export default function Pilih() {
  const q = useLocalSearchParams<{ categoryId: string; service?: string; provider?: string; order?: string }>();
  const place = usePlace(), { session } = useSession(), { submit, busy } = useCreateOrder();
  const [sort, setSort] = useState('recommended'), [service, setService] = useState<string | null>(q.service ?? null), [pick, setPick] = useState<string | null>(q.provider ?? null);
  const [when, setWhen] = useState(''), [showTime, setShowTime] = useState(false), [err, setErr] = useState<string | null>(null), [times] = useState(() => slots()), [moving, setMoving] = useState(false);
  const tried = useRef(false);
  useEffect(() => {
    if (place || tried.current) return; tried.current = true;
    void getOrderLocation().then(async (r) => { if (r.kind === 'manual') return router.push('/lokasi'); const d = await describe(r); setPlace({ lat: r.lat, lng: r.lng, district: d.district, address: d.street }); });
  }, [place]);
  const jasa = useLoad(() => ask<Service[]>(supabase.from('services').select('*').eq('category_id', q.categoryId).eq('active', true).order('is_visit').order('name')), [q.categoryId]);
  const chosen = jasa.data?.find((s) => s.id === service) ?? jasa.data?.[0];
  const found = useLoad(async () => place && chosen ? rpc<Found[]>('search_providers', { p_service_id: chosen.id, p_lat: place.lat, p_lng: place.lng, p_sort: sort }) : null, [chosen?.id, place?.lat, place?.lng, sort]);
  const p = found.data?.find((x) => x.provider_id === pick) ?? found.data?.[0];

  async function pesan() {
    if (!p || !chosen || !place) return;
    if (!session) return router.push('/masuk'); // kembali ke layar ini dengan pilihan utuh
    if (!place.address.trim()) return router.push('/lokasi');
    setErr(null);
    try {
      if (q.order) { setMoving(true); await rpc('reassign_order', { p_order_id: q.order, p_provider_id: p.provider_id, p_price_seen: p.price }); router.replace(`/pesanan/${q.order}`); return; }
      const id = await submit({ serviceId: chosen.id, providerId: p.provider_id, price: p.price, lat: place.lat, lng: place.lng, district: place.district, address: place.address, scheduledAt: when || null });
      if (id) router.replace(`/pesanan/${id}`);
    } catch (e) {
      const x: AppError = toAppError(e); setErr(x.message);
      if (x.code === 'price_changed' || x.code === 'provider_unavailable') void found.reload();
    } finally { setMoving(false); }
  }
  return (
    <Screen title={chosen?.name ?? 'Pilih jasa'} footer={p ? <><ErrorText text={err} /><Row><View style={{ flex: 1 }}><T s={13.5} w={600} c={C.muted}>Total akhir</T><T s={25} w={800}>{formatRupiah(p.price)}</T></View><PrimaryButton label="Pesan" busy={busy || moving} onPress={pesan} style={{ minWidth: 150 }} /></Row></> : undefined}>
      <ListState state={jasa.state} empty={!jasa.data?.length} emptyText="Jasa ini belum punya paket. Pilih jasa lain." onRetry={jasa.reload}>
        {!q.order && (jasa.data?.length ?? 0) > 1 ? <Choice items={jasa.data!.map((s) => ({ id: s.id, label: s.name }))} value={chosen?.id ?? null} onPick={(id) => { setService(id); setPick(null); }} /> : null}
        {chosen?.scope ? <T s={14} c={C.muted}>{chosen.scope}</T> : null}
        <Card>
          <Row><View style={{ flex: 1 }}><T w={700}>{place ? place.district || 'Lokasi Anda' : 'Mencari lokasi...'}</T><T s={14} c={C.muted} numberOfLines={1}>{place?.address || 'Tambahkan alamat atau patokan'}</T></View>{q.order ? null : <LinkButton label="Ubah" onPress={() => router.push('/lokasi')} />}</Row>
          {q.order ? null : <Row><T w={700} style={{ flex: 1 }}>{when ? formatTime(when) : 'Sekarang'}</T><LinkButton label="Pilih jam" onPress={() => setShowTime(!showTime)} /></Row>}
          {showTime ? <Choice items={times} value={when} onPick={(id) => { setWhen(id); setShowTime(false); }} /> : null}
        </Card>
        <Choice items={SORT} value={sort} onPick={(s) => { setSort(s); setPick(null); }} />
        {place ? <ListState state={found.state} empty={!found.data?.length} emptyText="Belum ada penyedia yang siap di sekitar Anda. Coba jam lain, jasa lain, atau tekan Bantuan." onRetry={found.reload}>
          {found.data?.map((x) => <Card key={x.provider_id} on={x.provider_id === p?.provider_id} onPress={() => setPick(x.provider_id)} label={`${x.name}, ${formatRupiah(x.price)}, ${x.reason}`}>
            <Row><Avatar uri={avatarUrl(x.photo_path)} name={x.name} size={60} /><View style={{ flex: 1, gap: 2 }}><Chip warn>{x.reason}</Chip><T s={16} w={700}>{x.name}</T><Row gap={8}><Rating value={x.rating} count={x.rating_count} /><T s={14} w={600} c={C.muted}>{formatDistance(x.distance_m)}</T></Row></View><T s={18} w={800}>{formatRupiah(x.price)}</T></Row>
          </Card>)}
          <T s={14} c={C.muted}>Harga sudah termasuk ongkos datang.</T>
        </ListState> : null}
      </ListState>
    </Screen>
  );
}
