import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { APP_NAME } from '@/lib/brand';
import { rpc } from '@/lib/supabase';
const TASK = 'begawe-lokasi', KEY = 'begawe.share';

export async function onLocations(locations: Location.LocationObject[]) {
  const id = await AsyncStorage.getItem(KEY), p = locations.at(-1);
  if (!id) return stopSharing();
  if (!p) return;
  try {
    const go = await rpc<boolean>('share_location', { p_order_id: id, p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_accuracy: p.coords.accuracy });
    if (go === false) await stopSharing();
  } catch (e) {
    // Sinyal hilang: biarkan berjalan, titik berikutnya menggantikan. Akun keluar atau pesanan bukan miliknya: berhenti.
    if (['forbidden', 'auth_required'].includes((e as { code?: string }).code ?? '')) await stopSharing();
  }
}
// Harus terdaftar saat modul dimuat, karena Android bisa membangunkan app tanpa membuka layar.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => { if (!error && data) await onLocations(data.locations); });

// Izin "saat aplikasi digunakan" cukup, asalkan dimulai ketika app terbuka dan notifikasinya terlihat.
export async function startSharing(orderId: string): Promise<'on' | 'denied'> {
  await AsyncStorage.setItem(KEY, orderId);
  if (!(await Location.requestForegroundPermissionsAsync()).granted) return 'denied';
  try {
    if (!(await Location.hasStartedLocationUpdatesAsync(TASK))) await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 20, showsBackgroundLocationIndicator: true, pausesUpdatesAutomatically: false,
      foregroundService: { notificationTitle: APP_NAME, notificationBody: `${APP_NAME} membagikan lokasi Anda sampai tiba`, notificationColor: '#0B6F63', killServiceOnDestroy: true },
    });
    return 'on';
  } catch (e) { console.warn('lokasi tidak bisa dibagikan', e); return 'denied'; }
}
// Dengan orderId: hanya berhenti bila memang pesanan itu yang sedang dibagikan.
export async function stopSharing(orderId?: string) {
  if (orderId && await AsyncStorage.getItem(KEY) !== orderId) return;
  await AsyncStorage.removeItem(KEY);
  try { if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK); } catch { /* belum pernah dimulai */ }
}
