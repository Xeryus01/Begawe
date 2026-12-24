process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost';
process.env.EXPO_PUBLIC_SUPABASE_KEY = 'uji';
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
  useFocusEffect: (f: () => void) => require('react').useEffect(f, [f]),
}));
jest.mock('@/ui/Maps', () => ({ TrackMap: () => null, PinMap: () => null }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));
jest.mock('expo-linking', () => ({ createURL: (p: string) => 'begawe:/' + p, parse: (u: string) => ({ queryParams: Object.fromEntries(new URL(u).searchParams) }) }));
