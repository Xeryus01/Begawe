import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { APP_NAME, PENJELAS } from '@/lib/brand';
import { C } from '@/lib/theme';
import { Logo, PrimaryButton, Row, T } from '@/ui';
import { Home, Tag } from '@/ui/icons';

const tiles = [[require('../assets/jasa/o_ac.jpg'), 250, 14, 96], [require('../assets/jasa/o_web.jpg'), -34, 150, 84], [require('../assets/jasa/o_drill.jpg'), 306, 140, 84], [require('../assets/jasa/o_video.jpg'), 292, 288, 88], [require('../assets/jasa/o_clean.jpg'), -16, 310, 80]] as const;
export default function Index() {
  const [last, setLast] = useState<string | null | undefined>();
  useEffect(() => { AsyncStorage.getItem('begawe.role').then(setLast, () => setLast(null)); }, []);
  if (last === undefined) return <View style={{ flex: 1, backgroundColor: C.green }} />;
  if (last) return <Redirect href={last === 'penyedia' ? '/penyedia' : '/beranda'} />;
  const go = (role: string, to: '/beranda' | '/penyedia') => { void AsyncStorage.setItem('begawe.role', role); router.replace(to); };
  const end = (x: number, y: number, r: number, icon: React.ReactNode) => <View style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: C.amber, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>;
  const say = (x: number, y: number, s: string) => <View style={{ position: 'absolute', left: x, top: y, backgroundColor: C.ink, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 }}><T s={14} w={700} c={C.white}>{s}</T></View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.green }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 12 }}>
        <Row style={{ paddingTop: 14 }}><Logo bg={C.white} line={C.green} /><T s={25} w={800} c={C.white}>{APP_NAME}</T></Row>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', marginHorizontal: -24 }}>
          <View style={{ width: 360, height: 400 }} accessible accessibilityLabel="Huruf b Begawe menghubungkan orang yang butuh dan orang yang mengerjakan">
            {tiles.map(([src, x, y, z], i) => <Image key={i} source={src} style={{ position: 'absolute', left: x, top: y, width: z, height: z, borderRadius: z * 0.27 }} />)}
            <Svg width={360} height={400} style={{ position: 'absolute' }}><Path d="M84 70V250a92 92 0 1 0 184 0a92 92 0 1 0 -184 0" fill="none" stroke={C.white} strokeWidth={50} strokeLinecap="round" /></Svg>
            {end(84, 66, 44, <Home size={40} color={C.ink} weight="fill" />)}{end(176, 250, 50, <Tag size={44} color={C.ink} weight="fill" />)}
            {say(112, 92, 'Butuh servis AC')}{say(92, 326, 'Siap begawe')}
          </View>
        </View>
        <T s={36} w={800} c={C.white} accessibilityRole="header">{'Ada yang butuh,\nada yang begawe'}</T>
        <T s={16} c="#E3F3EF" style={{ marginTop: 10, marginBottom: 20 }}>Begawe artinya bekerja. {PENJELAS}, harganya jelas dari awal.</T>
        <PrimaryButton tone="amber" label="Cari jasa" onPress={() => go('client', '/beranda')} />
        <PrimaryButton label="Saya penyedia jasa" onPress={() => go('penyedia', '/penyedia')} />
      </View>
    </SafeAreaView>
  );
}
