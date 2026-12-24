import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import MapView, { Marker, MarkerAnimated, AnimatedRegion, Polyline } from 'react-native-maps';
import { distance } from '@/features/tracking/eta';
import type { LatLng } from '@/lib/types';
import { C } from '@/lib/theme';
import Constants from 'expo-constants';
import * as Osm from './OsmMaps';
// Tipe pustaka melupakan children, padahal Marker biasa mendukungnya.
const Moving = MarkerAnimated as unknown as typeof Marker;
const ll = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });

function GooglePin({ value, onChange, height = 260 }: { value: LatLng; onChange: (p: LatLng) => void; height?: number }) {
  return <MapView style={{ height, borderRadius: 22 }} region={{ ...ll(value), latitudeDelta: 0.008, longitudeDelta: 0.008 }} onPress={(e) => onChange({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude })}>
    <Marker draggable coordinate={ll(value)} pinColor={C.green} onDragEnd={(e) => onChange({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude })} />
  </MapView>;
}
function GoogleTrack({ from, to, line, height = 340 }: { from: LatLng | null; to: LatLng | null; line?: LatLng[]; height?: number }) {
  const map = useRef<MapView>(null), last = useRef<LatLng | null>(null);
  const at = useRef<AnimatedRegion | null>(null);
  if (from && !at.current) at.current = new AnimatedRegion({ ...ll(from), latitudeDelta: 0, longitudeDelta: 0 });
  useEffect(() => {
    if (!from) return;
    // Penanda bergeser halus di antara dua kiriman lokasi. Tipe bawaan pustaka meminta field yang tidak dipakai.
    at.current?.timing({ ...ll(from), latitudeDelta: 0, longitudeDelta: 0, duration: 4000, useNativeDriver: false } as never).start();
    if (!last.current || distance(last.current, from) > 80) {
      last.current = from;
      map.current?.fitToCoordinates([from, ...(to ? [to] : [])].map(ll), { edgePadding: { top: 90, left: 60, right: 60, bottom: 60 }, animated: true });
    }
  }, [from?.lat, from?.lng, to?.lat, to?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const center = from ?? to;
  if (!center) return <View style={{ height, backgroundColor: C.line }} />;
  return <MapView ref={map} style={{ height }} initialRegion={{ ...ll(center), latitudeDelta: 0.02, longitudeDelta: 0.02 }} toolbarEnabled={false}>
    {line && line.length > 1 ? <Polyline coordinates={line.map(ll)} strokeColor={C.green} strokeWidth={5} /> : null}
    {to ? <Marker coordinate={ll(to)} title="Tujuan" pinColor={C.ink} /> : null}
    {from && at.current ? <Moving coordinate={at.current as never} title="Penyedia" anchor={{ x: 0.5, y: 0.5 }}><View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 4, borderColor: C.white, backgroundColor: C.green }} /></Moving> : null}
  </MapView>;
}
// Google Maps di Android menutup app bila kuncinya tidak ada. iPhone memakai Apple Maps, tanpa kunci.
const native = Platform.OS === 'ios' || !!Constants.expoConfig?.extra?.googleMaps;
export const PinMap = native ? GooglePin : Osm.PinMap;
export const TrackMap = native ? GoogleTrack : Osm.TrackMap;
