import { useCallback, useEffect, useRef, useState } from 'react';
import { ask, supabase } from '@/lib/supabase';
import type { LatLng } from '@/lib/types';
import { useTopic } from '@/lib/useTopic';
import { decode, eta, type Route } from './eta';
type Point = LatLng & { at: string };
export const newer = (a: Point | null, b: Point | null) => !b ? a : !a || Date.parse(b.at) > Date.parse(a.at) ? b : a;

export function useTracking(orderId: string, active: boolean) {
  const [point, setPoint] = useState<Point | null>(null), [route, setRoute] = useState<Route | null>(null), [now, setNow] = useState(Date.now());
  const asked = useRef(0);
  // Dibaca saat dibuka dan setiap kali tersambung lagi, supaya titik yang terlewat tidak hilang.
  const refresh = useCallback(async () => {
    try { const r = await ask<Point | null>(supabase.from('order_tracks').select('lat, lng, at').eq('order_id', orderId).maybeSingle()); if (r?.at) setPoint((p) => newer(p, r)); } catch { /* realtime tetap berjalan */ }
  }, [orderId]);
  useEffect(() => { if (active) void refresh(); }, [active, refresh]);
  useTopic(active ? `order:${orderId}` : null, (e, p) => { if (e === null) void refresh(); else if (e === 'location') setPoint((old) => newer(old, p as unknown as Point)); });
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, [active]);
  const off = !!point && !!route && eta(point, route).offRoute;
  useEffect(() => {
    if (!active || !point || (route && !off) || Date.now() - asked.current < 60000) return;
    asked.current = Date.now();
    supabase.functions.invoke('route', { body: { order_id: orderId, force: off } }).then(({ data }) => { if (data?.polyline) setRoute({ points: decode(data.polyline), meters: data.meters, seconds: data.seconds }); }).catch(() => {});
  }, [active, point, route, off, orderId]);
  return { point, route, ageSeconds: point ? Math.max(0, (now - Date.parse(point.at)) / 1000) : 0 };
}
