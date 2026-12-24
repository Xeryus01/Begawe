import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
import { Platform } from 'react-native';
import { ask, supabase } from './supabase';

// Digambar ulang menjadi JPEG baru, sehingga data lokasi di foto asli tidak ikut terkirim.
export async function prepareImage(uri: string, width = 0, height = 0): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > 1600 || !width) ctx.resize(width >= height ? { width: 1600 } : { height: 1600 });
  return (await (await ctx.renderAsync()).saveAsync({ compress: 0.7, format: SaveFormat.JPEG })).uri;
}
export async function takePhoto(from: 'camera' | 'library' = 'camera', front = false): Promise<string | null> {
  const camera = from === 'camera' && Platform.OS !== 'web';
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) return takePhoto('library');
  const opt: Picker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false, ...(front ? { cameraType: Picker.CameraType.front } : {}) };
  const r = camera ? await Picker.launchCameraAsync(opt) : await Picker.launchImageLibraryAsync(opt);
  const a = r.canceled ? null : r.assets[0];
  return a ? prepareImage(a.uri, a.width, a.height) : null;
}
export async function upload(bucket: 'attachments' | 'kyc' | 'avatars', uri: string, name: string = randomUUID()): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const path = `${data.user?.id}/${name}.jpg`;
  const bytes = Platform.OS === 'web' ? await (await fetch(uri)).arrayBuffer() : await new File(uri).arrayBuffer();
  const r = await supabase.storage.from(bucket).upload(path, bytes, { contentType: 'image/jpeg' });
  // Percobaan ulang setelah berkas ternyata sudah masuk: anggap berhasil.
  if (r.error && !/exists|duplicate/i.test(r.error.message)) await ask(Promise.resolve(r));
  return path;
}
const links = new Map<string, { url: string; until: number }>();
export async function photoUrl(path: string): Promise<string> {
  const c = links.get(path); if (c && c.until > Date.now()) return c.url;
  const d = await ask<{ signedUrl: string }>(supabase.storage.from('attachments').createSignedUrl(path, 3600));
  links.set(path, { url: d.signedUrl, until: Date.now() + 50 * 60e3 });
  return d.signedUrl;
}
