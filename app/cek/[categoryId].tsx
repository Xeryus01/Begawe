import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { AppError, toAppError } from '@/lib/errors';
import { takePhoto, upload } from '@/lib/image';
import { usePlace } from '@/lib/location';
import { useSession } from '@/lib/session';
import { ask, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Category, Found, Service, Symptom } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, Choice, ErrorText, H1, ListState, PhotoSlot, PrimaryButton, Row, Screen, T } from '@/ui';

export default function CekFoto() {
  const q = useLocalSearchParams<{ categoryId: string }>(), place = usePlace(), { session } = useSession();
  const [cat, setCat] = useState<string | null>(q.categoryId === 'pilih' ? null : q.categoryId), [sym, setSym] = useState<string | null>(null), [photos, setPhotos] = useState<(string | null)[]>([null, null]);
  const [off, setOff] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), id = useRef(randomUUID());
  const base = useLoad(async () => { const [cats, symptoms, services] = await Promise.all([ask<Category[]>(supabase.from('categories').select('*').eq('is_open', true).order('sort')), ask<Symptom[]>(supabase.from('symptoms').select('*')), ask<Service[]>(supabase.from('services').select('*').eq('active', true).eq('is_visit', false))]); return { cats, symptoms, services }; }, []);
  const s = base.data?.symptoms.find((x) => x.id === sym), service = base.data?.services.find((x) => x.category_id === cat);
  const near = useLoad(async () => place && service ? (await rpc<Found[]>('search_providers', { p_service_id: service.id, p_lat: place.lat, p_lng: place.lng })).slice(0, 3) : [], [service?.id, place?.lat, place?.lng]);
  const chosen = near.data?.filter((p) => !off.includes(p.provider_id)) ?? [];
  useEffect(() => { setSym(null); setPhotos([null, null]); setOff([]); id.current = randomUUID(); }, [cat]);
  const shoot = async (i: number) => { try { const uri = await takePhoto(); if (uri) { id.current = randomUUID(); setPhotos((p) => p.map((x, k) => k === i ? uri : x)); } } catch (e) { setErr(toAppError(e).message); } };
  async function kirim() {
    if (!session) return router.push('/masuk'); if (!place) return router.push('/lokasi');
    setBusy(true); setErr(null);
    try {
      if (photos.some((p) => !p)) throw new AppError('photos_required');
      const paths = await Promise.all(photos.map((p, i) => upload('attachments', p!, `${id.current}-${i}`)));
      await rpc('create_inquiry', { p_id: id.current, p_symptom_id: sym, p_lat: place.lat, p_lng: place.lng, p_district: place.district, p_photo_paths: paths, p_provider_ids: chosen.map((p) => p.provider_id) });
      router.replace(`/cek/hasil/${id.current}`);
    } catch (e) { setErr(toAppError(e).message); if (toAppError(e).code === 'provider_unavailable') void near.reload(); } finally { setBusy(false); }
  }
  return (
    <Screen title="Cek lewat foto" footer={s && !s.danger ? <><ErrorText text={err} /><PrimaryButton label={photos.every(Boolean) ? 'Minta harga, gratis' : 'Lengkapi 2 foto dulu'} busy={busy} disabled={!photos.every(Boolean) || (!!place && !chosen.length)} onPress={kirim} /></> : undefined}>
      <ListState state={base.state} emptyText="" onRetry={base.reload}>
        <H1>Apa yang bermasalah?</H1>
        <Choice items={base.data?.cats.map((c) => ({ id: c.id, label: c.name })) ?? []} value={cat} onPick={setCat} />
        {cat ? <><T s={17} w={700}>Pilih yang paling mirip</T><Choice items={base.data?.symptoms.filter((x) => x.category_id === cat).map((x) => ({ id: x.id, label: x.label })) ?? []} value={sym} onPick={(x) => { setSym(x); id.current = randomUUID(); }} /></> : null}
        {s?.danger ? <Card style={{ backgroundColor: '#FBE9E7' }}><T s={18} w={800} c={C.red} accessibilityRole="alert">Menjauh dulu, jangan difoto.</T><T>Kalau aman dijangkau, matikan MCB utama. Jangan siram air ke alat listrik. Keluar dari ruangan yang berasap.</T><PrimaryButton tone="red" label="Telepon 112, darurat" onPress={() => Linking.openURL('tel:112')} /><PrimaryButton tone="white" label="Telepon PLN 123" onPress={() => Linking.openURL('tel:123')} /></Card> : null}
        {s && !s.danger ? <>
          <T s={17} w={700}>Kirim 2 foto</T><Row>{[0, 1].map((i) => <PhotoSlot key={i} uri={photos[i]} label={s.photo_hints[i] ?? 'Foto lain'} onPress={() => shoot(i)} />)}</Row>
          <T s={14} c={C.muted}>Foto dari jarak aman saja. Jangan membuka alat atau menyentuh kabel.</T>
          {!place ? <PrimaryButton tone="white" label="Pilih lokasi" onPress={() => router.push('/lokasi')} /> : <ListState state={near.state} empty={!near.data?.length} emptyText="Belum ada penyedia yang siap di sekitar Anda. Coba lagi nanti." onRetry={near.reload}><T w={700}>Dikirim ke {chosen.length} penyedia</T>{near.data?.map((p) => { const on = !off.includes(p.provider_id); return <Card key={p.provider_id} on={on} label={p.name} onPress={() => { id.current = randomUUID(); setOff(on ? [...off, p.provider_id] : off.filter((x) => x !== p.provider_id)); }}><Row><T w={700} style={{ flex: 1 }}>{p.name}</T><T s={14} w={700} c={on ? C.green : C.muted}>{on ? 'Dipilih' : 'Tidak dipilih'}</T></Row></Card>; })}</ListState>}
        </> : null}
      </ListState>
    </Screen>
  );
}
