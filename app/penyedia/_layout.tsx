import { Tabs } from 'expo-router';
import { C, F } from '@/lib/theme';
import { Home, Orders, Tag } from '@/ui/icons';
export default function ProviderTabs() {
  const icon = (I: typeof Home) => ({ color, focused }: { color: unknown; focused: boolean }) => <I size={26} color={color as string} weight={focused ? 'fill' : 'regular'} />;
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.green, tabBarInactiveTintColor: C.muted, tabBarLabelStyle: { fontFamily: F[700], fontSize: 12.5 }, tabBarStyle: { minHeight: 64 }, sceneStyle: { backgroundColor: C.bg } }}>
    <Tabs.Screen name="index" options={{ title: 'Kerja', tabBarIcon: icon(Home) }} /><Tabs.Screen name="riwayat" options={{ title: 'Pekerjaan', tabBarIcon: icon(Orders) }} /><Tabs.Screen name="harga" options={{ title: 'Harga', tabBarIcon: icon(Tag) }} /><Tabs.Screen name="daftar" options={{ href: null, tabBarStyle: { display: 'none' } }} />
  </Tabs>;
}
