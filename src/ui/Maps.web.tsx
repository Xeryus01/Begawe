// Versi web hanya dipakai panel admin dan pratinjau; peta aslinya ada di Maps.tsx untuk Android dan iOS.
import { View } from 'react-native';
import { T } from './index';
import { C } from '@/lib/theme';
import type { LatLng } from '@/lib/types';
const Box = ({ height, text }: { height: number; text: string }) => <View style={{ height, borderRadius: 22, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center', padding: 20 }}><T w={600} c={C.deep} style={{ textAlign: 'center' }}>{text}</T></View>;
export const PinMap = ({ height = 160 }: { value: LatLng; onChange: (p: LatLng) => void; height?: number }) => <Box height={height} text="Peta tampil di app HP." />;
export const TrackMap = ({ height = 200, from }: { from: LatLng | null; to: LatLng | null; line?: LatLng[]; height?: number }) => <Box height={height} text={from ? 'Lokasi penyedia diterima. Peta tampil di app HP.' : 'Peta tampil di app HP.'} />;
