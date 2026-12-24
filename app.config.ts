import type { ExpoConfig } from 'expo/config';
// Ganti android.package dan ios.bundleIdentifier sebelum rilis pertama; setelah rilis tidak bisa diubah.
const config: ExpoConfig = {
  name: 'Begawe', slug: 'begawe', scheme: 'begawe', version: '0.1.0', orientation: 'portrait', icon: './assets/icon.png', userInterfaceStyle: 'light',
  ios: { supportsTablet: false, bundleIdentifier: 'app.begawe.sementara', infoPlist: { UIBackgroundModes: ['location'] } },
  android: { package: 'app.begawe.sementara', adaptiveIcon: { backgroundColor: '#0B6F63', foregroundImage: './assets/adaptive.png', monochromeImage: './assets/mono.png' } },
  web: { favicon: './assets/favicon.png', bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router', 'expo-web-browser', 'expo-font',
    ['expo-location', { locationWhenInUsePermission: 'Begawe memakai lokasi untuk mencari penyedia terdekat dan menampilkan perjalanan penyedia ke client.', isAndroidForegroundServiceEnabled: true, isAndroidBackgroundLocationEnabled: false }],
    ['expo-image-picker', { cameraPermission: 'Begawe memakai kamera untuk foto masalah, foto hasil, dan verifikasi.', photosPermission: 'Begawe memakai foto yang Anda pilih untuk dikirim ke penyedia.', microphonePermission: false }],
    ['expo-notifications', { icon: './assets/notif.png', color: '#0B6F63' }],
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_KEY, iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_KEY }],
  ],
  extra: { googleMaps: !!process.env.GOOGLE_MAPS_ANDROID_KEY, eas: { projectId: process.env.EAS_PROJECT_ID } },
};
export default config;
