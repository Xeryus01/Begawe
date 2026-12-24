import assert from "node:assert/strict";
import { Webhook } from "npm:standardwebhooks@1";
import { handle } from "./handler.ts";
import { sendCode } from "./channel.ts";

const SECRET = btoa("rahasia-uji-yang-cukup-panjang-123");
const waha = { OTP_CHANNEL: "waha", WAHA_URL: "https://waha.test", WAHA_API_KEY: "k" };
const cloud = { OTP_CHANNEL: "cloud", WA_PHONE_ID: "99", WA_TOKEN: "t", WA_TEMPLATE: "kode_masuk" };
function fake(status = 200) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  return { calls, f: ((url: string, init: RequestInit) => { calls.push({ url, body: JSON.parse(init.body as string) }); return Promise.resolve(new Response("{}", { status })); }) as unknown as typeof fetch };
}
function signed(ok = true) {
  const body = JSON.stringify({ user: { phone: "6281234567890" }, sms: { otp: "482913" } });
  const at = new Date();
  return new Request("http://x", { method: "POST", body, headers: { "webhook-id": "1", "webhook-timestamp": String(Math.floor(at.getTime() / 1000)), "webhook-signature": ok ? new Webhook(SECRET).sign("1", at, body) : "v1,salah" } });
}
Deno.test("waha: satu permintaan ke sendText", async () => {
  const { calls, f } = fake();
  await sendCode("6281234567890", "482913", waha, f);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://waha.test/api/sendText");
  assert.equal(calls[0].body.chatId, "6281234567890@c.us");
  assert.match(String(calls[0].body.text), /482913 adalah kode masuk Begawe/);
});
Deno.test("cloud: template authentication", async () => {
  const { calls, f } = fake();
  await sendCode("6281234567890", "482913", cloud, f);
  assert.match(calls[0].url, /^https:\/\/graph\.facebook\.com\/v\d+\.0\/99\/messages$/);
  assert.equal(calls[0].body.type, "template");
});
Deno.test("tanda tangan salah ditolak tanpa mengirim", async () => {
  const { calls, f } = fake();
  assert.equal((await handle(signed(false), { ...waha, SEND_SMS_HOOK_SECRET: "v1,whsec_" + SECRET }, async () => true, f)).status, 401);
  assert.equal(calls.length, 0);
});
Deno.test("kelebihan kiriman 429, gateway mati 502", async () => {
  const env = { ...waha, SEND_SMS_HOOK_SECRET: "v1,whsec_" + SECRET };
  const a = fake();
  assert.equal((await handle(signed(), env, async () => false, a.f)).status, 429);
  assert.equal(a.calls.length, 0);
  assert.equal((await handle(signed(), env, async () => true, fake(500).f)).status, 502);
  assert.equal((await handle(signed(), env, async () => true, fake().f)).status, 200);
});
Deno.test("log tidak memuat kode atau nomor lengkap", async () => {
  const seen: string[] = []; const asli = console.error; console.error = (...x) => { seen.push(x.join(" ")); };
  try { await handle(signed(), { ...waha, SEND_SMS_HOOK_SECRET: "v1,whsec_" + SECRET }, async () => true, fake(500).f); } finally { console.error = asli; }
  assert.match(seen.join(), /\+62812\*{4}890/);
  assert.doesNotMatch(seen.join(), /482913|6281234567890/);
});
