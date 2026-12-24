import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { rpc } from './supabase';
if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

export async function registerPush() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (Platform.OS === 'web' || !Device.isDevice || !projectId) return;
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('pesanan', { name: 'Pesanan dan chat', importance: Notifications.AndroidImportance.HIGH });
    if (!(await Notifications.requestPermissionsAsync()).granted) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await rpc('register_push_token', { p_token: data }); await AsyncStorage.setItem('begawe.push', data);
  } catch (e) { console.warn('notifikasi belum aktif', e); }
}
export async function forgetPush() {
  const t = await AsyncStorage.getItem('begawe.push');
  if (t) { await rpc('forget_push_token', { p_token: t }).catch(() => {}); await AsyncStorage.removeItem('begawe.push'); }
}
