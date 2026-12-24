export type Begin = { needs_fetch: boolean; from_lat: number; from_lng: number; to_lat: number; to_lng: number; route: string | null; route_meters: number | null; route_seconds: number | null };
type Deps = { begin: (id: string, force: boolean) => Promise<Begin | null>; save: (id: string, line: string, meters: number, seconds: number) => Promise<void>; key: string; fetch: typeof fetch };
const at = (latitude: number, longitude: number) => ({ location: { latLng: { latitude, longitude } } });
export async function handle(req: Request, d: Deps) {
  const { order_id, force } = await req.json();
  const b = await d.begin(order_id, !!force);
  if (!b) return new Response("", { status: 403 });
  if (b.needs_fetch) {
    for (const travelMode of ["TWO_WHEELER", "DRIVE"]) {
      try {
        const r = await d.fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
          method: "POST", signal: AbortSignal.timeout(5000),
          headers: { "content-type": "application/json", "x-goog-api-key": d.key, "x-goog-fieldmask": "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline" },
          body: JSON.stringify({ origin: at(b.from_lat, b.from_lng), destination: at(b.to_lat, b.to_lng), travelMode }),
        });
        const x = (await r.json()).routes?.[0];
        if (!x?.polyline) continue;
        const out = { polyline: x.polyline.encodedPolyline as string, meters: (x.distanceMeters ?? 0) as number, seconds: parseInt(x.duration) || 0 };
        await d.save(order_id, out.polyline, out.meters, out.seconds);
        return Response.json(out);
      } catch (e) { console.error("rute gagal:", (e as Error).name); }
    }
  }
  return b.route ? Response.json({ polyline: b.route, meters: b.route_meters, seconds: b.route_seconds }) : new Response(null, { status: 204 });
}
