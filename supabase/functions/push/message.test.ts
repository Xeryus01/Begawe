import assert from "node:assert/strict";
import { buildMessage, KINDS } from "./message.ts";
import { handle } from "./handler.ts";

Deno.test("setiap jenis punya judul dan tautan, tanpa isi pribadi", () => {
  for (const kind of KINDS) {
    const m = buildMessage(kind, "abc");
    assert.ok(m.title.length > 5 && m.url.endsWith("/abc"));
    assert.doesNotMatch(m.title + m.body, /Rp|Jalan|\d{4,}/);
  }
  assert.equal(buildMessage("order_accepted", "x").title, "Penyedia siap, silakan bayar");
});

const row = { id: 1, user_id: "u", kind: "order_new", ref_id: "r", sent_at: null };
function deps(reply: unknown[], tokens = ["A", "B"]) {
  const log = { claimed: 0, dropped: [] as string[], sent: 0 };
  return { log, d: {
    secret: "s", claim: async () => log.claimed++ === 0, tokens: async () => tokens,
    drop: async (t: string) => { log.dropped.push(t); },
    post: async () => { log.sent++; return reply as { status: string; details?: { error?: string } }[]; },
  } };
}
const req = (secret: string, record: unknown = row) => new Request("http://x", { method: "POST", headers: { "x-webhook-secret": secret }, body: JSON.stringify({ record }) });

Deno.test("rahasia salah ditolak", async () => {
  const { d, log } = deps([]);
  assert.equal((await handle(req("salah"), d)).status, 401);
  assert.equal(log.sent, 0);
});
Deno.test("kiriman ulang tidak mengirim dua kali", async () => {
  const { d, log } = deps([{ status: "ok" }, { status: "ok" }]);
  await handle(req("s"), d); await handle(req("s"), d);
  assert.equal(log.sent, 1);
});
Deno.test("token mati dihapus", async () => {
  const { d, log } = deps([{ status: "ok" }, { status: "error", details: { error: "DeviceNotRegistered" } }]);
  await handle(req("s"), d);
  assert.deepEqual(log.dropped, ["B"]);
});
