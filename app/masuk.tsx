import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { APP_NAME } from '@/lib/brand';
import { errorText, toAppError } from '@/lib/errors';
import { normalizePhone } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Chip, ErrorText, Field, goBack, H1, LinkButton, Logo, PrimaryButton, Screen, T } from '@/ui';

const otpError = (e: { status?: number; message?: string }) => e.status === 429 || /429|otp_limit|rate limit/i.test(e.message ?? '') ? 'otp_limit' : toAppError(e).code === 'offline' ? 'offline' : 'otp_failed';
export async function google(link = false): Promise<'ok' | 'cancel'> {
  const redirectTo = Platform.OS === 'web' ? window.location.origin + '/masuk' : Linking.createURL('/masuk');
  const o = { provider: 'google' as const, options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' } };
  const { data, error } = link ? await supabase.auth.linkIdentity(o) : await supabase.auth.signInWithOAuth(o);
  if (error) throw error;
  if (Platform.OS === 'web') return 'ok';
  const r = await WebBrowser.openAuthSessionAsync(data.url!, redirectTo);
  if (r.type !== 'success') return 'cancel';
  const code = Linking.parse(r.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('unknown');
  const x = await supabase.auth.exchangeCodeForSession(code);
  if (x.error) throw x.error;
  return 'ok';
}
// tambah=1: menambahkan nomor ke akun Google yang sedang masuk.
export default function Masuk() {
  const add = useLocalSearchParams<{ tambah?: string }>().tambah === '1';
  const [hp, setHp] = useState(''), [phone, setPhone] = useState<string | null>(null), [code, setCode] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [wait, setWait] = useState(0), [last, setLast] = useState<string | null>(null);
  const checking = useRef(false);
  useEffect(() => { AsyncStorage.getItem('begawe.masuk').then(setLast, () => {}); }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const done = async (how: string) => { await AsyncStorage.setItem('begawe.masuk', how).catch(() => {}); goBack(); };

  async function send() {
    const p = normalizePhone(hp);
    if (!p) return setErr('Nomornya belum benar. Contoh: 0812 3456 7890');
    setBusy(true); setErr(null);
    try { const { error } = add ? await supabase.auth.updateUser({ phone: p }) : await supabase.auth.signInWithOtp({ phone: p }); if (error) throw error; setPhone(p); setCode(''); setWait(60); }
    catch (e) { setErr(errorText(otpError(e as Error))); } finally { setBusy(false); }
  }
  async function check(token: string) {
    if (checking.current || !phone) return;
    checking.current = true; setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone, token, type: add ? 'phone_change' : 'sms' });
      if (error) { setCode(''); setErr(errorText(toAppError(error).code === 'offline' ? 'offline' : 'otp_wrong')); } else await done('wa');
    } catch (e) { setErr(toAppError(e).message); } finally { checking.current = false; setBusy(false); }
  }
  async function viaGoogle() {
    setBusy(true); setErr(null);
    try { if (await google() === 'ok' && Platform.OS !== 'web') await done('google'); } catch (e) { setErr(toAppError(e).message); } finally { setBusy(false); }
  }
  if (phone) return (
    <Screen title="Isi kode">
      <T s={16} c={C.muted}>Kode {APP_NAME} sudah dikirim ke WhatsApp {hp}.</T>
      <Field label="Kode 6 angka" autoFocus keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={6} value={code} editable={!busy} style={{ fontSize: 28, letterSpacing: 12, textAlign: 'center' }}
        onChangeText={(s) => { const c = s.replace(/\D/g, ''); setCode(c); if (c.length === 6) void check(c); }} />
      <ErrorText text={err} />
      {busy ? <T c={C.muted}>Memeriksa kode...</T> : null}
      {wait > 0 ? <T c={C.muted} style={{ textAlign: 'center', paddingVertical: 12 }}>Kirim ulang bisa dipakai {wait} detik lagi</T> : <LinkButton label="Kirim ulang kode" onPress={send} />}
      <LinkButton label="Ganti nomor" c={C.muted} onPress={() => { setPhone(null); setErr(null); }} />
      {add ? null : <PrimaryButton tone="white" label="Masuk dengan Google saja" onPress={viaGoogle} disabled={busy} />}
    </Screen>
  );
  return (
    <Screen>
      <Logo size={64} /><H1>{add ? 'Tambah nomor WhatsApp' : `Masuk ke ${APP_NAME}`}</H1>
      <T s={16} c={C.muted}>{add ? 'Penyedia dan admin menghubungi Anda lewat app, bukan nomor ini.' : 'Pilihan Anda tersimpan. Ini hanya diminta sekali di HP ini.'}</T>
      {last === 'wa' && !add ? <Chip>Terakhir dipakai: WhatsApp</Chip> : null}
      <Field label="Nomor WhatsApp" placeholder="Contoh: 0812 3456 7890" keyboardType="phone-pad" autoComplete="tel" value={hp} onChangeText={setHp} onSubmitEditing={send} />
      <ErrorText text={err} />
      <PrimaryButton label="Kirim kode ke WhatsApp" onPress={send} busy={busy} />
      {add ? null : <><T c={C.muted} style={{ textAlign: 'center' }}>atau</T>{last === 'google' ? <Chip>Terakhir dipakai: Google</Chip> : null}<PrimaryButton tone="white" label="Masuk dengan Google" onPress={viaGoogle} disabled={busy} /></>}
    </Screen>
  );
}
