import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { onLocations, startSharing, stopSharing } from '@/features/tracking/shareLocation';
import { AppError } from '@/lib/errors';
import { rpc } from '@/lib/supabase';
jest.mock('@/lib/supabase', () => ({ rpc: jest.fn() }));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-location', () => ({ Accuracy: { High: 4 }, requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })), requestBackgroundPermissionsAsync: jest.fn(), hasStartedLocationUpdatesAsync: jest.fn(async () => false), startLocationUpdatesAsync: jest.fn(), stopLocationUpdatesAsync: jest.fn() }));
const L = Location as jest.Mocked<typeof Location>, call = rpc as jest.Mock;
const at = [{ coords: { latitude: -2.1, longitude: 106.1, accuracy: 8 } }] as unknown as Location.LocationObject[];
beforeEach(async () => { jest.clearAllMocks(); await AsyncStorage.clear(); L.hasStartedLocationUpdatesAsync.mockResolvedValue(false); L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never); });

test('mulai berbagi dengan notifikasi yang terlihat, tanpa meminta izin latar belakang', async () => {
  expect(await startSharing('o')).toBe('on');
  const opt = L.startLocationUpdatesAsync.mock.calls[0][1]!;
  expect(opt.foregroundService?.notificationBody).toMatch(/sampai tiba/); expect(opt.timeInterval).toBe(5000); expect(opt.distanceInterval).toBe(20);
  expect(L.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});
test('izin ditolak: tidak memulai, tidak macet', async () => {
  L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false } as never);
  expect(await startSharing('o')).toBe('denied'); expect(L.startLocationUpdatesAsync).not.toHaveBeenCalled();
});
test('server bilang sudah tiba: berhenti', async () => {
  await startSharing('o'); L.hasStartedLocationUpdatesAsync.mockResolvedValue(true); call.mockResolvedValue(false);
  await onLocations(at); expect(L.stopLocationUpdatesAsync).toHaveBeenCalled();
});
test('sinyal hilang: tetap berjalan; akun keluar: berhenti', async () => {
  await startSharing('o'); L.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
  call.mockRejectedValueOnce(new AppError('offline')); await onLocations(at); expect(L.stopLocationUpdatesAsync).not.toHaveBeenCalled();
  call.mockRejectedValueOnce(new AppError('auth_required')); await onLocations(at); expect(L.stopLocationUpdatesAsync).toHaveBeenCalled();
});
test('membuka pekerjaan lain tidak menghentikan lokasi pesanan yang sedang dijalani', async () => {
  await startSharing('sedang-jalan'); L.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
  await stopSharing('pekerjaan-lain'); expect(L.stopLocationUpdatesAsync).not.toHaveBeenCalled();
  await stopSharing('sedang-jalan'); expect(L.stopLocationUpdatesAsync).toHaveBeenCalledTimes(1);
});
