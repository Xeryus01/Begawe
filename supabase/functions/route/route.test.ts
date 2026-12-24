import assert from "node:assert/strict";
import { handle, type Begin } from "./handler.ts";

const row: Begin = { needs_fetch: true, from_lat: -2.1, from_lng: 106.1, to_lat: -2.2, to_lng: 106.2, route: null, route_meters: null, route_seconds: null };
const req = () => new Request("http://x", { method: "POST", body: JSON.stringify({ order_id: "o" }) });
const google = (replies: unknown[]) => { const modes: string[] = []; return { modes, f: ((_: string, i: RequestInit) => { modes.push(JSON.parse(i.body as string).travelMode); return Promise.resolve(Response.json(replies.shift() ?? {})); }) as unknown as typeof fetch }; };
const hit = { routes: [{ polyline: { encodedPolyline: "abc" }, distanceMeters: 1200, duration: "360s" }] };

Deno.test("orang luar 403, Google tidak dipanggil", async () => {
  const g = google([hit]);
  assert.equal((await handle(req(), { begin: async () => null, save: async () => {}, key: "k", fetch: g.f })).status, 403);
  assert.equal(g.modes.length, 0);
});
Deno.test("rute tersimpan dikembalikan tanpa memanggil Google", async () => {
  const g = google([hit]);
  const r = await handle(req(), { begin: async () => ({ ...row, needs_fetch: false, route: "lama", route_meters: 5, route_seconds: 6 }), save: async () => {}, key: "k", fetch: g.f });
  assert.deepEqual(await r.json(), { polyline: "lama", meters: 5, seconds: 6 });
  assert.equal(g.modes.length, 0);
});
Deno.test("motor kosong, mobil dipakai, hasil disimpan", async () => {
  const g = google([{}, hit]); const saved: unknown[] = [];
  const r = await handle(req(), { begin: async () => row, save: async (...x) => { saved.push(x); }, key: "k", fetch: g.f });
  assert.deepEqual(g.modes, ["TWO_WHEELER", "DRIVE"]);
  assert.deepEqual(await r.json(), { polyline: "abc", meters: 1200, seconds: 360 });
  assert.deepEqual(saved, [["o", "abc", 1200, 360]]);
});
Deno.test("Google gagal: 204, app tetap jalan tanpa garis rute", async () => {
  assert.equal((await handle(req(), { begin: async () => row, save: async () => {}, key: "k", fetch: google([{}, {}]).f })).status, 204);
});
