import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, View, type ViewStyle } from 'react-native';
import { APP_NAME } from '@/lib/brand';
import { usePlace } from '@/lib/location';
import { formatRupiah } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ask, people, supabase } from '@/lib/supabase';
import { C, shadow } from '@/lib/theme';
import type { Category, Order } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, H1, HelpButton, ListState, Logo, Row, Screen, T } from '@/ui';
import { Camera, Right } from '@/ui/icons';

const LOOK: Record<string, [number, string]> = {
  'Servis AC': [require('../../assets/jasa/o_ac.jpg'), '#C1DDF1'], 'Tukang dan listrik': [require('../../assets/jasa/o_drill.jpg'), '#FDE8B6'], 'Bersih rumah': [require('../../assets/jasa/o_clean.jpg'), '#C5E7DD'],
  'Video editor': [require('../../assets/jasa/o_video.jpg'), '#E0DFEF'], 'Web dev': [require('../../assets/jasa/o_web.jpg'), '#C7E5E5'], 'Desain grafis': [require('../../assets/jasa/o_web.jpg'), '#C7E5E5'],
  'Foto studio': [require('../../assets/jasa/o_studio.jpg'), '#F9DCCF'], 'Foto acara': [require('../../assets/jasa/o_studio.jpg'), '#F9DCCF'], 'Video acara': [require('../../assets/jasa/o_video.jpg'), '#E0DFEF'],
};
const GROUPS = [['rumah', 'Rumah'], ['digital', 'Digital'], ['studio', 'Studio']] as const;
export default function Beranda() {
  const place = usePlace(), { session } = useSession(), uid = session?.user.id;
  const [group, setGroup] = useState<string>('rumah');
  const cats = useLoad(async () => {
    const [list, mine] = await Promise.all([ask<Category[]>(supabase.from('categories').select('*').order('sort')), uid ? ask<{ category_id: string }[]>(supabase.from('category_interest').select('category_id')) : []]);
    return { list, wanted: new Set(mine.map((m) => m.category_id)) };
  }, [uid]);
  const last = useLoad(async () => {
    if (!uid) return null;
    const [o] = await ask<(Order & { service: { category_id: string } | null })[]>(supabase.from('orders').select('*, service:services(category_id)').eq('client_id', uid).eq('status', 'completed').not('service_id', 'is', null).order('created_at', { ascending: false }).limit(1));
    return o?.provider_id ? { o, name: (await people([o.provider_id]))[o.provider_id]?.full_name ?? '' } : null;
  }, [uid]);
  async function want(c: Category) {
    if (!uid) return router.push('/masuk');
    await ask(supabase.from('category_interest').upsert({ category_id: c.id }, { onConflict: 'category_id,user_id', ignoreDuplicates: true })).catch(() => {}); void cats.reload();
  }
  const shown = cats.data?.list.filter((c) => c.group === group) ?? [];
  return (
    <Screen top={<Row style={{ paddingHorizontal: 20, paddingTop: 12 }}><Pressable accessibilityRole="button" accessibilityLabel="Ubah lokasi" onPress={() => router.push('/lokasi')} style={{ flex: 1 }}><Row gap={11}><Logo size={44} /><View style={{ flex: 1 }}><T s={13} w={600} c={C.muted}>{APP_NAME} di sekitar</T><T s={16} w={700} numberOfLines={1}>{place?.district || 'Pilih lokasi'} ›</T></View></Row></Pressable><HelpButton /></Row>}>
      <H1>{'Butuh jasa apa\nhari ini?'}</H1>
      <Row gap={4} style={{ backgroundColor: '#E8EEEB', borderRadius: 18, padding: 4 }}>{GROUPS.map(([id, n]) => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: id === group }} onPress={() => setGroup(id)} style={{ flex: 1, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: id === group ? C.white : 'transparent' }}><T w={700} c={id === group ? C.ink : C.muted}>{n}</T></Pressable>)}</Row>
      <ListState state={cats.state} empty={!shown.length} emptyText="Belum ada jasa di kelompok ini. Tekan Bantuan untuk mengusulkan." onRetry={cats.reload}>
        <Row gap={12} style={{ flexWrap: 'wrap', alignItems: 'stretch' }}>{shown.map((c, i) => {
          const [img, bg] = LOOK[c.name] ?? [require('../../assets/jasa/o_drill.jpg'), C.tint], wide = i === 0 && c.is_open, on = cats.data!.wanted.has(c.id);
          const body = <><Image source={img} style={wide ? { position: 'absolute', right: 0, top: 0, bottom: 0, width: '56%', height: '100%' } : { width: '100%', height: 112 }} /><View style={{ padding: 16, marginTop: wide ? 'auto' : 0 }}><T s={wide ? 21 : 16.5} w={800}>{c.name}</T><T s={13.5} w={700} c={c.is_open ? '#37504A' : on ? C.deep : C.green}>{c.is_open ? 'Lihat harga di sekitar' : on ? 'Nanti dikabari' : 'Kabari saya'}</T></View></>;
          return <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.is_open ? c.name : `${c.name}, segera dibuka. ${on ? 'Nanti dikabari' : 'Kabari saya'}`} onPress={() => c.is_open ? router.push(`/pilih/${c.id}`) : void want(c)} style={[{ backgroundColor: bg, borderRadius: 26, overflow: 'hidden', flexBasis: wide ? '100%' : '45%', flexGrow: 1, minHeight: wide ? 132 : 176 }, shadow as ViewStyle]}>{body}</Pressable>;
        })}</Row>
        {shown.some((c) => !c.is_open) ? <T s={14} c={C.muted}>Segera dibuka. Tekan supaya kami mengabari Anda.</T> : null}
      </ListState>
      <Card label="Cek gratis lewat foto" onPress={() => router.push('/cek/pilih')}><Row><View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><Camera size={22} color={C.white} weight="fill" /></View><View style={{ flex: 1 }}><T w={700}>Belum tahu masalahnya?</T><T s={14} c={C.muted}>Cek gratis lewat foto</T></View><Right size={18} color={C.muted} /></Row></Card>
      {last.data ? <Card label="Pesan lagi" onPress={() => router.push({ pathname: '/pilih/[categoryId]', params: { categoryId: last.data!.o.service!.category_id, service: last.data!.o.service_id!, provider: last.data!.o.provider_id! } })}><Row><View style={{ flex: 1 }}><T w={700}>{last.data.o.title}</T><T s={13.5} c={C.muted}>{last.data.name}, terakhir {formatRupiah(last.data.o.price)}</T></View><T w={700} c={C.green}>Pesan lagi</T></Row></Card> : null}
    </Screen>
  );
}
