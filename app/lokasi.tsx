import { useEffect, useState } from 'react';
import { ask, supabase } from '@/lib/supabase';
import { describe, getOrderLocation, setPlace, usePlace, type Place } from '@/lib/location';
import { C } from '@/lib/theme';
import { Choice, ErrorText, Field, goBack, H1, PrimaryButton, Screen, T } from '@/ui';
import { PinMap } from '@/ui/Maps';

type District = { id: number; name: string; lat: number; lng: number };
export default function Lokasi() {
  const now = usePlace();
  const [p, setP] = useState<Place | null>(now), [list, setList] = useState<District[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  useEffect(() => { ask<District[]>(supabase.from('districts').select('*').order('name')).then(setList).catch(() => {}); }, []);
  async function gps() {
    setBusy(true); setErr(null);
    const r = await getOrderLocation();
    if (r.kind === 'manual') setErr('GPS belum bisa dipakai. Pilih kecamatan di bawah, lalu tulis alamatnya.');
    else { const d = await describe(r); setP((o) => ({ lat: r.lat, lng: r.lng, district: d.district, address: o?.address || d.street })); }
    setBusy(false);
  }
  return (
    <Screen title="Lokasi pengerjaan" footer={<PrimaryButton label="Pakai lokasi ini" disabled={!p || !p.address.trim()} onPress={() => { setPlace(p!); goBack(); }} />}>
      <H1>Di mana jasanya dikerjakan?</H1>
      <PrimaryButton tone="white" label="Pakai lokasi saya sekarang" busy={busy} onPress={gps} />
      <ErrorText text={err} />
      {p ? <><PinMap value={p} onChange={(x) => setP({ ...p, ...x })} /><T s={14} c={C.muted}>Geser penanda bila titiknya kurang pas.</T></> : null}
      <T w={700}>Kecamatan</T>
      <Choice items={list.map((d) => ({ id: d.name, label: d.name }))} value={p?.district ?? null} onPick={(n) => { const d = list.find((x) => x.name === n)!; setP((o) => ({ lat: o?.lat ?? d.lat, lng: o?.lng ?? d.lng, address: o?.address ?? '', district: n })); }} />
      <Field label="Alamat atau patokan" placeholder="Contoh: pagar hijau, seberang musala" value={p?.address ?? ''} multiline maxLength={300} editable={!!p} onChangeText={(address) => p && setP({ ...p, address })} />
      <T s={14} c={C.muted}>Alamat hanya terlihat oleh penyedia pilihan Anda, setelah Anda membayar.</T>
    </Screen>
  );
}
