import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import type { LatLng } from './types';

export async function getOrderLocation(): Promise<({ kind: 'gps' } & LatLng) | { kind: 'manual' }> {
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return { kind: 'manual' };
    const p = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((r) => setTimeout(() => r(null), 12000)),
    ]) ?? await Location.getLastKnownPositionAsync();
    return p ? { kind: 'gps', lat: p.coords.latitude, lng: p.coords.longitude } : { kind: 'manual' };
  } catch { return { kind: 'manual' }; }
}
export async function describe(p: LatLng): Promise<{ district: string; street: string }> {
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng });
    return { district: (a?.district ?? a?.subregion ?? '').replace(/^Kec(amatan|\.)?\s*/i, ''), street: [a?.street, a?.streetNumber].filter(Boolean).join(' ') };
  } catch { return { district: '', street: '' }; }
}

export type Place = LatLng & { district: string; address: string };
let place: Place | null = null; const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
void AsyncStorage.getItem('begawe.place').then((s) => { if (s && !place) { place = JSON.parse(s); tell(); } }).catch(() => {});
export function setPlace(p: Place) { place = p; void AsyncStorage.setItem('begawe.place', JSON.stringify(p)); tell(); }
export const usePlace = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => place, () => null);
