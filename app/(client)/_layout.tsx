import { Tabs } from 'expo-router';
import { C, F } from '@/lib/theme';
import { Home, Orders, User } from '@/ui/icons';
export default function ClientTabs() {
  const icon = (I: typeof Home) => ({ color, focused }: { color: unknown; focused: boolean }) => <I size={26} color={color as string} weight={focused ? 'fill' : 'regular'} />;
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.green, tabBarInactiveTintColor: C.muted, tabBarLabelStyle: { fontFamily: F[700], fontSize: 12.5 }, tabBarStyle: { minHeight: 64 }, sceneStyle: { backgroundColor: C.bg } }}>
    <Tabs.Screen name="beranda" options={{ title: 'Beranda', tabBarIcon: icon(Home) }} /><Tabs.Screen name="pesanan" options={{ title: 'Pesanan', tabBarIcon: icon(Orders) }} /><Tabs.Screen name="akun" options={{ title: 'Akun', tabBarIcon: icon(User) }} />
  </Tabs>;
}
