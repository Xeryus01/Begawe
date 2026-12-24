import { View } from 'react-native';
import { C } from '@/lib/theme';
import type { LatLng } from '@/lib/types';
import { MapFrame } from './MapFrame';
export const PinMap = ({ value, onChange, height = 260 }: { value: LatLng; onChange: (p: LatLng) => void; height?: number }) => <MapFrame data={{ pin: { lat: value.lat, lng: value.lng } }} onPoint={onChange} height={height} radius={22} />;
export const TrackMap = ({ from, to, line, height = 340 }: { from: LatLng | null; to: LatLng | null; line?: LatLng[]; height?: number }) => from || to ? <MapFrame data={{ from, to, line }} height={height} /> : <View style={{ height, backgroundColor: C.line }} />;
