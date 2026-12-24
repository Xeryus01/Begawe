import { Link, Slot, usePathname } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { APP_NAME } from '@/lib/brand';
import { toAppError } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { ErrorText, Field, H1, LinkButton, Logo, PrimaryButton, Row, T } from '@/ui';
import Masuk, { google } from '../masuk';

const MENU = [['/admin', 'Verifikasi'], ['/admin/pesanan', 'Pesanan'], ['/admin/masalah', 'Masalah'], ['/admin/bantuan', 'Bantuan'], ['/admin/paket', 'Jasa dan paket']] as const;
export default function Admin() {
  const { session, ready } = useSession(), path = usePathname();
  const [gate, setGate] = useState<'cek' | 'daftar' | 'kode' | 'masuk' | 'bukan'>('cek'), [factor, setFactor] = useState<{ id: string; qr?: string; secret?: string } | null>(null), [code, setCode] = useState(''), [err, setErr] = useState<string | null>(null);
  const check = useCallback(async () => {
    if (await rpc<boolean>('is_admin')) return setGate('masuk');
    const { data } = await supabase.auth.mfa.listFactors(), ok = data?.totp[0];
    if (ok) { setFactor({ id: ok.id }); const { data: a } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(); return setGate(a?.currentLevel === 'aal2' ? 'bukan' : 'kode'); }
    setGate('daftar');
  }, []);
  useEffect(() => { if (session) check().catch((e) => { setErr(toAppError(e).message); setGate('bukan'); }); }, [session?.user.id, check]); // eslint-disable-line react-hooks/exhaustive-deps
  async function enroll() {
    setErr(null);
    const { data: old } = await supabase.auth.mfa.listFactors();
    for (const f of old?.all.filter((x) => x.status === 'unverified') ?? []) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: APP_NAME, friendlyName: APP_NAME });
    if (error) return setErr(toAppError(error).message);
    setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function verify() { setErr(null); const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor!.id, code }); if (error) { setCode(''); return setErr('Kode salah. Lihat kode terbaru di aplikasi autentikator.'); } await check(); }
  if (Platform.OS !== 'web' || gate === 'bukan') return <View style={{ padding: 40, gap: 12 }}><H1>Halaman tidak ditemukan</H1><ErrorText text={err} /><Link href="/beranda"><T w={700} c={C.green}>Ke beranda</T></Link></View>;
  if (ready && !session) return <Masuk />;
  if (gate === 'cek') return <View style={{ padding: 40 }}><T>Memeriksa akses...</T></View>;
  // Supabase memakai email sebagai nama akun di autentikator; akun yang hanya punya nomor HP selalu gagal.
  if (gate === 'daftar' && !session?.user.email) return <View style={{ padding: 40, gap: 16, width: '100%', maxWidth: 440 }}><H1>Hubungkan Google dulu</H1><T c={C.muted}>Akun admin butuh email untuk verifikasi dua langkah.</T><PrimaryButton label="Hubungkan Google" onPress={() => google(true).catch((e) => setErr(toAppError(e).message))} /><ErrorText text={err} /><LinkButton label="Keluar" onPress={() => supabase.auth.signOut()} /></View>;
  if (gate !== 'masuk') return <View style={{ padding: 40, gap: 16, width: '100%', maxWidth: 440 }}><H1>Verifikasi dua langkah</H1>
    {gate === 'daftar' && !factor ? <><T c={C.muted}>Panel admin wajib memakai aplikasi autentikator, misalnya Google Authenticator.</T><PrimaryButton label="Siapkan" onPress={enroll} /></> : <>
      {factor?.qr ? <><Image source={{ uri: factor.qr }} style={{ width: 200, height: 200 }} accessibilityLabel="Kode QR autentikator" /><T s={13}>Atau ketik kunci: {factor.secret}</T></> : null}
      <Field label="Kode 6 angka dari autentikator" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} onSubmitEditing={verify} /><PrimaryButton label="Lanjut" disabled={code.length !== 6} onPress={verify} /></>}
    <ErrorText text={err} /><LinkButton label="Keluar" onPress={() => supabase.auth.signOut()} /></View>;
  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: C.bg, minHeight: '100%' }}>
      <View style={{ width: 220, flexGrow: 1, maxWidth: 260, backgroundColor: C.green, padding: 16, gap: 4 }}><Row style={{ marginBottom: 16 }}><Logo size={36} bg={C.white} line={C.green} /><T s={20} w={800} c={C.white}>{APP_NAME}</T></Row>
        {MENU.map(([href, n]) => { const on = path === href; return <Link key={href} href={href} style={{ padding: 13, borderRadius: 13, backgroundColor: on ? C.white : 'transparent' }}><T w={700} c={on ? C.ink : C.white}>{n}</T></Link>; })}</View>
      <View style={{ flexGrow: 999, flexBasis: 480, padding: 28, gap: 16 }}><Slot /></View>
    </View>
  );
}
