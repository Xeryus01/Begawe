import { Webhook } from "npm:standardwebhooks@1";
import { type OtpEnv, sendCode } from "./channel.ts";
const fail = (http_code: number, message: string) => Response.json({ error: { http_code, message } }, { status: http_code });
export async function handle(req: Request, env: OtpEnv, allowed: (phone: string) => Promise<boolean>, f: typeof fetch = fetch) {
  let phone: string, code: string;
  try {
    const hook = new Webhook((env.SEND_SMS_HOOK_SECRET ?? "").replace("v1,whsec_", ""));
    const p = hook.verify(await req.text(), Object.fromEntries(req.headers)) as { user: { phone: string }; sms: { otp: string } };
    phone = p.user.phone.replace(/\D/g, ""); code = p.sms.otp;
  } catch { return fail(401, "invalid_signature"); }
  if (!await allowed("+" + phone)) return fail(429, "otp_limit");
  try { await sendCode(phone, code, env, f); }
  catch (e) {
    console.error(`kode gagal dikirim ke +${phone.slice(0, 5)}****${phone.slice(-3)}: ${(e as Error).message}`);
    return fail(502, "otp_failed");
  }
  return Response.json({});
}
