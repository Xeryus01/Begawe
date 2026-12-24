// Di web lokasi hanya terkirim selama halaman ini terbuka; di app Android tetap jalan saat layar terkunci.
import { rpc } from '@/lib/supabase';
let order: string | null = null, watch: number | null = null, sent = 0;
export async function startSharing(orderId: string): Promise<'on' | 'denied'> {
  if (!navigator.geolocation) return 'denied';
  if (order === orderId && watch !== null) return 'on';
  await stopSharing(); order = orderId; sent = 0;
  return new Promise((done) => {
    watch = navigator.geolocation.watchPosition((p) => {
      done('on');
      if (order !== orderId || Date.now() - sent < 5000) return;
      sent = Date.now();
      rpc<boolean>('share_location', { p_order_id: orderId, p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_accuracy: p.coords.accuracy })
        .then((go) => { if (go === false) void stopSharing(orderId); }, (e) => { if (['forbidden', 'auth_required'].includes(e.code)) void stopSharing(orderId); });
    }, (e) => { if (e.code === 1) { void stopSharing(orderId); done('denied'); } }, { enableHighAccuracy: true, maximumAge: 5000 });
  });
}
export async function stopSharing(orderId?: string) {
  if (orderId && order !== orderId) return;
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  order = null; watch = null;
}
