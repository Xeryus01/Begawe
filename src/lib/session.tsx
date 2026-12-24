import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
const Ctx = createContext<{ session: Session | null; ready: boolean }>({ session: null, ready: false });
export function SessionProvider({ children }: { children: ReactNode }) {
  const [v, set] = useState<{ session: Session | null; ready: boolean }>({ session: null, ready: false });
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => set({ session: data.session, ready: true }));
    const { data } = supabase.auth.onAuthStateChange((_, session) => set({ session, ready: true }));
    return () => data.subscription.unsubscribe();
  }, []);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useSession = () => useContext(Ctx);
