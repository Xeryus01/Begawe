import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { stopSharing } from '@/features/tracking/shareLocation';
import { toAppError } from '@/lib/errors';
import { takePhoto, upload } from '@/lib/image';
import { forgetPush } from '@/lib/push';
import { useSession } from '@/lib/session';
import { ask, avatarUrl, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { useLoad } from '@/lib/useLoad';
import { Avatar, Card, ConfirmButton, ErrorText, Field, H1, LinkButton, PrimaryButton, Row, Screen, T } from '@/ui';
import { google } from '../masuk';

export default function Akun() {
  const { session, ready } = useSession(), user = session?.user;
  const me = useLoad(() => user ? ask<{ full_name: string; photo_path: string | null }>(supabase.from('profiles').select('full_name, photo_path').eq('id', user.id).single()) : Promise.resolve(null), [user?.id]);
  const [name, setName] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => setName(null), [user?.id]);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await f(); } catch (e) { setErr(toAppError(e).message); } finally { setBusy(false); } };
  const save = (v: { full_name?: string; photo_path?: string }) => run(async () => { await ask(supabase.from('profiles').update(v).eq('id', user!.id)); setName(null); await me.reload(); });
  const work = () => { void AsyncStorage.setItem('begawe.role', 'penyedia'); router.replace('/penyedia'); };
  if (ready && !user) return <Screen back={false}><H1>Akun</H1><Card><T>Masuk untuk memesan, chat, dan melihat riwayat.</T><PrimaryButton label="Masuk" onPress={() => router.push('/masuk')} /></Card><PrimaryButton tone="amber" label="Punya keahlian? Terima pesanan" onPress={work} /></Screen>;
  const linked = user?.identities?.some((i) => i.provider === 'google');
  return (
    <Screen back={false}>
      <H1>Akun</H1>
      <Row><Avatar uri={avatarUrl(me.data?.photo_path)} name={me.data?.full_name ?? ''} size={64} /><LinkButton label="Ganti foto" onPress={() => run(async () => { const u = await takePhoto('library'); if (u) await save({ photo_path: await upload('avatars', u) }); })} /></Row>
      <Field label="Nama" value={name ?? me.data?.full_name ?? ''} onChangeText={setName} maxLength={80} placeholder="Nama Anda" />
      {name !== null && name.trim() ? <PrimaryButton label="Simpan nama" busy={busy} onPress={() => save({ full_name: name.trim() })} /> : null}
      <ErrorText text={err} />
      <Card>
        <Row><T style={{ flex: 1 }} w={600}>Nomor WhatsApp</T>{user?.phone ? <T c={C.muted}>+{user.phone}</T> : <LinkButton label="Tambah" onPress={() => router.push('/masuk?tambah=1')} />}</Row>
        <Row><T style={{ flex: 1 }} w={600}>Google</T>{linked ? <T c={C.muted}>Terhubung</T> : <LinkButton label="Hubungkan" onPress={() => run(() => google(true))} />}</Row>
      </Card>
      <PrimaryButton tone="amber" label="Punya keahlian? Terima pesanan" onPress={work} />
      <ConfirmButton label="Keluar" ask="Tekan sekali lagi untuk keluar" onPress={() => run(async () => { await stopSharing(); await forgetPush(); await supabase.auth.signOut(); })} />
    </Screen>
  );
}
