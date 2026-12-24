import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppError, toAppError } from '@/lib/errors';
import { takePhoto, upload } from '@/lib/image';
import { getOrderLocation, usePlace } from '@/lib/location';
import { useSession } from '@/lib/session';
import { ask, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { useLoad } from '@/lib/useLoad';
import { Choice, ErrorText, Field, ListState, PhotoSlot, PrimaryButton, Row, Screen, T } from '@/ui';
import { loadCatalog, PriceCard } from '@/ui/Prices';

export default function Daftar() {
  const { session } = useSession(), uid = session?.user.id, place = usePlace();
  const [name, setName] = useState(''), [cat, setCat] = useState<string | null>(null), [price, setPrice] = useState<Record<string, number | undefined>>({}), [ktp, setKtp] = useState<string | null>(null), [face, setFace] = useState<string | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const { data, state, reload } = useLoad(loadCatalog, []);
  useEffect(() => { if (uid) ask<{ full_name: string }>(supabase.from('profiles').select('full_name').eq('id', uid).single()).then((p) => setName((n) => n || p.full_name)).catch(() => {}); }, [uid]);
  const chosen = Object.entries(price).filter((x): x is [string, number] => x[1] !== undefined), current = cat ?? data?.cats[0]?.id;
  async function kirim() {
    if (!uid) return router.push('/masuk'); if (!session?.user.phone) return router.push('/masuk?tambah=1');
    setBusy(true); setErr(null);
    try {
      const g = await getOrderLocation(), at = g.kind === 'gps' ? g : place;
      if (!at) { router.push('/lokasi'); throw new AppError('location_required'); }
      await ask(supabase.from('profiles').update({ full_name: name.trim() }).eq('id', uid));
      const [k, f] = await Promise.all([upload('kyc', ktp!, `ktp-${randomUUID()}`), upload('kyc', face!, `wajah-${randomUUID()}`)]);
      await rpc('submit_provider', { p_ktp_path: k, p_selfie_path: f, p_lat: at.lat, p_lng: at.lng, p_prices: chosen.map(([service_id, p]) => ({ service_id, price: p })) });
      router.replace('/penyedia');
    } catch (e) { setErr(toAppError(e).message); } finally { setBusy(false); }
  }
  const missing = !name.trim() ? 'Isi nama dulu' : !chosen.length ? 'Pilih minimal satu jasa' : !ktp || !face ? 'Lengkapi 2 foto dulu' : null;
  const shoot = async (set: (u: string) => void, front: boolean) => { try { const u = await takePhoto('camera', front); if (u) set(u); } catch (e) { setErr(toAppError(e).message); } };
  return (
    <Screen title="Gabung Begawe" footer={<><ErrorText text={err} /><PrimaryButton label={missing ?? 'Kirim pendaftaran'} disabled={!!missing || chosen.some(([, p]) => p < 5000)} busy={busy} onPress={kirim} /></>}>
      <Field label="Nama yang dilihat client" value={name} onChangeText={setName} maxLength={80} placeholder="Contoh: Sejuk Teknik" />
      <ListState state={state} emptyText="" onRetry={reload}><T w={700}>Jasa dan harga Anda</T><Choice items={data?.cats.map((c) => ({ id: c.id, label: c.name })) ?? []} value={current ?? null} onPick={setCat} />
        {data?.services.filter((s) => s.category_id === current).map((s) => <PriceCard key={s.id} s={s} percent={data.percent} value={price[s.id]} onChange={(v) => setPrice({ ...price, [s.id]: v })} />)}</ListState>
      <T w={700}>Foto untuk verifikasi</T><Row><PhotoSlot label="Foto KTP" uri={ktp} onPress={() => shoot(setKtp, false)} /><PhotoSlot label="Foto wajah" uri={face} onPress={() => shoot(setFace, true)} /></Row>
      <T s={14} c={C.muted}>Hanya admin yang bisa membuka foto ini, dan setiap kali dibuka dicatat. Area layanan mengikuti lokasi Anda, sampai 10 km.</T>
    </Screen>
  );
}
