import type { LatLng } from '@/lib/types';
export type Route = { points: LatLng[]; meters: number; seconds: number };
const R = 111195; // meter per derajat
const flat = (p: LatLng, o: LatLng) => ({ x: (p.lng - o.lng) * R * Math.cos((o.lat * Math.PI) / 180), y: (p.lat - o.lat) * R });
export const distance = (a: LatLng, b: LatLng) => { const d = flat(b, a); return Math.hypot(d.x, d.y); };

// Titik terdekat pada garis rute, lalu sisa panjangnya. Cukup teliti untuk jarak dalam kota.
export function eta(point: LatLng, route: Route) {
  let best = { off: Infinity, left: 0, index: 0 }, total = 0;
  const lens = route.points.slice(1).map((p, i) => { const d = distance(route.points[i], p); total += d; return d; });
  let done = 0;
  lens.forEach((len, i) => {
    const a = flat(route.points[i], point), b = flat(route.points[i + 1], point), dx = b.x - a.x, dy = b.y - a.y;
    const k = len ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / (dx * dx + dy * dy))) : 0;
    const off = Math.hypot(a.x + dx * k, a.y + dy * k);
    if (off < best.off) best = { off, left: total - done - len * k, index: i + 1 };
    done += len;
  });
  const share = total ? best.left / total : 0;
  return { meters: Math.round(share * route.meters), minutes: Math.max(1, Math.ceil(share * route.seconds / 60 - 1e-6)), offRoute: best.off > 150, rest: [point, ...route.points.slice(best.index)] };
}
export function decode(line: string): LatLng[] {
  const out: LatLng[] = []; let i = 0, lat = 0, lng = 0;
  const next = () => { let r = 0, s = 0, b; do { b = line.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < line.length) { lat += next(); lng += next(); out.push({ lat: lat / 1e5, lng: lng / 1e5 }); }
  return out;
}
export const ageText = (s: number) => s <= 60 ? 'Lokasi langsung' : `Lokasi terakhir ${Math.floor(s / 60)} menit lalu`;
