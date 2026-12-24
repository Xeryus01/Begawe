import { PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, useFonts } from '@expo-google-fonts/plus-jakarta-sans';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import '@/features/tracking/shareLocation';
import { registerPush } from '@/lib/push';
import { SessionProvider, useSession } from '@/lib/session';
import { C } from '@/lib/theme';

function open(r: Notifications.NotificationResponse | null) {
  const url = r?.notification.request.content.data?.url;
  if (typeof url === 'string' && /^\/(pesanan|pekerjaan|thread)\/[\w-]+$/.test(url)) router.push(url as never);
}
function Push() {
  const { session } = useSession(), id = session?.user.id;
  useEffect(() => { if (id) void registerPush(); }, [id]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    open(Notifications.getLastNotificationResponse());
    const s = Notifications.addNotificationResponseReceivedListener(open);
    return () => s.remove();
  }, []);
  return null;
}
export default function Layout() {
  const [ok, failed] = useFonts({ PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  if (!ok && !failed) return null;
  return <SessionProvider><StatusBar style="dark" /><Push /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}><Stack.Screen name="lokasi" options={{ presentation: 'modal' }} /></Stack></SessionProvider>;
}
