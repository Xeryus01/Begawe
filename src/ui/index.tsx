import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { APP_NAME, HELP_WHATSAPP } from '@/lib/brand';
import { formatRupiah } from '@/lib/format';
import { photoUrl } from '@/lib/image';
import { rpc, supabase } from '@/lib/supabase';
import { C, F, shadow } from '@/lib/theme';
import type { LoadState } from '@/lib/useLoad';
import { Back, Check, Help, Minus, Plus, Star } from './icons';

export function T({ children, s = 15, w = 500, c = C.ink, style, ...p }: { children: ReactNode; s?: number; w?: keyof typeof F; c?: string; style?: StyleProp<TextStyle>; numberOfLines?: number; accessibilityRole?: 'header' | 'alert' }) {
  return <Text {...p} style={[{ fontFamily: F[w], fontSize: s, lineHeight: Math.round(s * (s > 24 ? 1.2 : 1.4)), color: c, letterSpacing: s > 24 ? -0.6 : 0 }, style]}>{children}</Text>;
}
export const H1 = ({ children }: { children: ReactNode }) => <T s={28} w={800} accessibilityRole="header">{children}</T>;
export const Row = ({ children, gap = 12, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
export function Card({ children, onPress, on, style, label }: { children: ReactNode; onPress?: () => void; on?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const st: StyleProp<ViewStyle> = [{ backgroundColor: on ? '#EFF8F5' : C.white, borderRadius: 22, padding: 16, gap: 10, borderWidth: 2, borderColor: on ? C.green : 'transparent' }, shadow as ViewStyle, style];
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on }} onPress={onPress} style={st}>{children}</Pressable> : <View style={st}>{children}</View>;
}

type Btn = { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; tone?: 'green' | 'amber' | 'white' | 'red'; big?: boolean; style?: StyleProp<ViewStyle> };
export function PrimaryButton({ label, onPress, busy, disabled, tone = 'green', big, style }: Btn) {
  const off = busy || disabled;
  const bg = { green: C.green, amber: C.amber, white: C.white, red: C.red }[tone], fg = tone === 'amber' || tone === 'white' ? C.ink : C.white;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={!!off} onPress={onPress}
      style={({ pressed }) => [{ minHeight: big ? 88 : 56, borderRadius: big ? 26 : 20, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, borderWidth: tone === 'white' ? 1.5 : 0, borderColor: C.line }, style]}>
      {busy ? <ActivityIndicator color={fg} accessibilityLabel="Sedang diproses" /> : <T s={big ? 22 : 16.5} w={big ? 800 : 700} c={fg} style={{ textAlign: 'center' }}>{label}</T>}
    </Pressable>
  );
}
export const LinkButton = ({ label, onPress, c = C.green }: { label: string; onPress: () => void; c?: string }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T w={700} c={c} style={{ textAlign: 'center' }}>{label}</T></Pressable>
);
// Untuk hal yang tidak bisa dibatalkan: ketukan pertama bertanya, ketukan kedua menjalankan.
export function ConfirmButton({ label, ask, onPress }: { label: string; ask: string; onPress: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 5000); return () => clearTimeout(t); }, [sure]);
  return <LinkButton label={sure ? ask : label} c={C.red} onPress={() => { if (sure) { setSure(false); onPress(); } else setSure(true); }} />;
}
export function IconButton({ icon, label, onPress, solid }: { icon: ReactNode; label: string; onPress: () => void; solid?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[{ width: 48, height: 48, borderRadius: 24, backgroundColor: solid ? C.green : C.white, alignItems: 'center', justifyContent: 'center' }, shadow as ViewStyle]}>{icon}</Pressable>;
}
export function HelpButton() {
  return <IconButton label={`Bantuan ${APP_NAME}`} icon={<Help size={22} color={C.ink} />} onPress={async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) { try { router.push(`/thread/${await rpc<string>('open_help_thread')}`); return; } catch { /* lanjut ke WhatsApp */ } }
    if (HELP_WHATSAPP) void Linking.openURL(`https://wa.me/${HELP_WHATSAPP}`); else router.push('/masuk');
  }} />;
}
export const goBack = () => { if (router.canGoBack()) router.back(); else router.replace('/beranda'); };
export function Screen({ title, children, footer, back = true, scroll = true, top }: { title?: string; children: ReactNode; footer?: ReactNode; back?: boolean; scroll?: boolean; top?: ReactNode }) {
  const body = { padding: 20, gap: 16, flexGrow: 1 } as const;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {top ?? <Row style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          {back ? <IconButton label="Kembali" icon={<Back size={22} color={C.ink} />} onPress={goBack} /> : null}
          <T s={19} w={700} style={{ flex: 1 }} numberOfLines={1} accessibilityRole="header">{title ?? ''}</T><HelpButton />
        </Row>}
        {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={body}>{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
        {footer ? <View style={[{ backgroundColor: C.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24, gap: 8 }, shadow as ViewStyle]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function ListState({ state, empty, emptyText, onRetry, children }: { state: LoadState; empty?: boolean; emptyText: string; onRetry: () => void; children?: ReactNode }) {
  if (state === 'loading') return <View style={{ padding: 40 }}><ActivityIndicator color={C.green} accessibilityLabel="Memuat" /></View>;
  if (state === 'error' || state === 'offline') return <Card><T w={700} accessibilityRole="alert">{state === 'offline' ? 'Tidak ada internet.' : 'Belum bisa dimuat.'}</T><T c={C.muted}>{state === 'offline' ? 'Sambungkan internet, lalu coba lagi.' : 'Tekan tombol di bawah untuk mencoba lagi.'}</T><PrimaryButton label="Coba lagi" onPress={onRetry} /></Card>;
  return empty ? <Card><T c={C.muted}>{emptyText}</T></Card> : <>{children}</>;
}
export const ErrorText = ({ text }: { text: string | null }) => text ? <Row style={{ backgroundColor: '#FBE9E7', borderRadius: 14, padding: 12 }}><T w={600} c={C.red} style={{ flex: 1 }} accessibilityRole="alert">{text}</T></Row> : null;
export const Field = ({ label, style, ...p }: TextInputProps & { label: string }) => (
  <View style={{ gap: 7 }}><T w={700}>{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={C.muted} {...p} style={[{ minHeight: 54, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 16, paddingVertical: 12, fontFamily: F[500], fontSize: 16.5, color: C.ink }, style]} /></View>
);
export function Choice({ items, value, onPick }: { items: { id: string; label: string }[]; value: string | null; onPick: (id: string) => void }) {
  return <Row gap={6} style={{ flexWrap: 'wrap' }}>{items.map((x) => { const on = x.id === value; return (
    <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onPick(x.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 16, borderWidth: 2, borderColor: on ? C.green : C.line, backgroundColor: on ? C.tint : C.white }}><T w={700} c={on ? C.deep : C.ink}>{x.label}</T></Pressable>); })}</Row>;
}
export function PriceStepper({ value, onChange, step = 5000, min = 5000 }: { value: number; onChange: (n: number) => void; step?: number; min?: number }) {
  const b = (label: string, n: number, icon: ReactNode) => <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={n < min} onPress={() => onChange(n)} style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center', opacity: n < min ? 0.4 : 1 }}>{icon}</Pressable>;
  return <Row>{b('Kurangi Rp5.000', value - step, <Minus size={22} color={C.deep} />)}
    <TextInput accessibilityLabel="Harga" keyboardType="number-pad" value={formatRupiah(value)} onChangeText={(s) => onChange(Math.min(1e8, Number(s.replace(/\D/g, '')) || 0))} style={{ flex: 1, minWidth: 0, textAlign: 'center', fontFamily: F[800], fontSize: 26, color: C.ink }} />
    {b('Tambah Rp5.000', value + step, <Plus size={22} color={C.deep} />)}</Row>;
}
export const KV = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => <Row><T style={{ flex: 1 }} c={strong ? C.ink : C.muted} w={strong ? 700 : 500}>{k}</T><T s={strong ? 21 : 15} w={strong ? 800 : 700}>{v}</T></Row>;
export const Chip = ({ children, warn }: { children: ReactNode; warn?: boolean }) => <View style={{ alignSelf: 'flex-start', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: warn ? C.warn : C.tint }}><T s={12.5} w={700} c={warn ? C.warnInk : C.deep}>{children}</T></View>;
export const Rating = ({ value, count }: { value: number | null; count: number }) => count ? <Row gap={4}><Star size={14} color="#E09A00" weight="fill" /><T s={14} w={600} c={C.muted}>{String(value).replace('.', ',').slice(0, 3)} ({count})</T></Row> : <T s={14} w={600} c={C.muted}>Penyedia baru</T>;
export function Avatar({ uri, name, size = 52 }: { uri?: string | null; name: string; size?: number }) {
  const st = { width: size, height: size, borderRadius: size * 0.34 };
  return uri ? <Image source={{ uri }} style={st} accessibilityIgnoresInvertColors /> : <View style={[st, { backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }]}><T s={size * 0.34} w={800} c={C.deep}>{name.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase() || '?'}</T></View>;
}
export function Photo({ path, uri, label, style }: { path?: string | null; uri?: string; label: string; style?: { width?: number | `${number}%`; height?: number } }) {
  const [src, setSrc] = useState(uri);
  useEffect(() => { let on = true; if (uri) setSrc(uri); else if (path) photoUrl(path).then((u) => on && setSrc(u)).catch(() => {}); return () => { on = false; }; }, [path, uri]);
  const st = { width: 200, height: 150, borderRadius: 20, backgroundColor: C.line, ...style } as const;
  return src ? <Image source={{ uri: src }} accessibilityLabel={label} style={st} /> : <View style={st} accessibilityLabel={label} />;
}
export function PhotoSlot({ label, uri, onPress }: { label: string; uri: string | null; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={uri ? `${label}, sudah ada. Tekan untuk mengganti` : `Ambil foto: ${label}`} onPress={onPress} style={{ flex: 1, minHeight: 124, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 2, borderStyle: uri ? 'solid' : 'dashed', borderColor: uri ? C.green : '#8FA59F', backgroundColor: C.white }}>
    {uri ? <Image source={{ uri }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
    {uri ? <View style={{ position: 'absolute', right: 8, top: 8, borderRadius: 14, backgroundColor: C.green, padding: 5 }}><Check size={16} color={C.white} weight="bold" /></View> : <T w={700} c={C.green} style={{ textAlign: 'center', padding: 10 }}>{label}</T>}
  </Pressable>;
}
export const Logo = ({ size = 40, bg = C.green, line = C.white }: { size?: number; bg?: string; line?: string }) => (
  <View accessibilityLabel={`Logo ${APP_NAME}`} style={{ width: size, height: size, borderRadius: size * 0.27, backgroundColor: bg, padding: size * 0.14 }}>
    <Svg viewBox="0 0 92 100" width="100%" height="100%"><Path d="M26 26V60a22 22 0 1 0 44 0a22 22 0 1 0 -44 0" fill="none" stroke={line} strokeWidth={13} strokeLinecap="round" /><Circle cx={26} cy={20} r={11} fill={C.amber} /><Circle cx={48} cy={60} r={8.5} fill={C.amber} /></Svg>
  </View>
);
