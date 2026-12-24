import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { toAppError } from './errors';

const web = Platform.OS === 'web';
export const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL || 'http://localhost', process.env.EXPO_PUBLIC_SUPABASE_KEY || 'kosong', {
  auth: { ...(web ? {} : { storage: AsyncStorage }), flowType: 'pkce', detectSessionInUrl: web, persistSession: true, autoRefreshToken: true },
});
if (!web) AppState.addEventListener('change', (s) => { if (s === 'active') supabase.auth.startAutoRefresh(); else supabase.auth.stopAutoRefresh(); });

export async function ask<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  let r; try { r = await p; } catch (e) { throw toAppError(e); }
  if (r.error) throw toAppError(r.error);
  return r.data as T;
}
export const rpc = <T = void>(name: string, args: Record<string, unknown> = {}) => ask<T>(supabase.rpc(name, args));
export const avatarUrl = (path: string | null | undefined) => path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : null;
export async function people(ids: (string | null)[]): Promise<Record<string, { full_name: string; photo_path: string | null }>> {
  const want = [...new Set(ids.filter(Boolean))];
  if (!want.length) return {};
  const rows = await ask<{ id: string; full_name: string; photo_path: string | null }[]>(supabase.from('profiles').select('id, full_name, photo_path').in('id', want));
  return Object.fromEntries(rows.map((r) => [r.id, r]));
}
