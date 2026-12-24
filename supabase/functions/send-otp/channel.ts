export type OtpEnv = Record<string, string | undefined>;
export async function sendCode(phone: string, code: string, env: OtpEnv, f: typeof fetch = fetch) {
  const post = async (url: string, headers: Record<string, string>, body: unknown) => {
    const r = await f(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`gateway ${r.status}`);
  };
  const to = phone.replace(/\D/g, "");
  if (env.OTP_CHANNEL === "cloud") {
    const code_ = [{ type: "text", text: code }];
    return await post(`https://graph.facebook.com/v23.0/${env.WA_PHONE_ID}/messages`, { authorization: `Bearer ${env.WA_TOKEN}` }, {
      messaging_product: "whatsapp", to, type: "template",
      template: { name: env.WA_TEMPLATE, language: { code: "id" }, components: [{ type: "body", parameters: code_ }, { type: "button", sub_type: "url", index: "0", parameters: code_ }] },
    });
  }
  if (env.OTP_CHANNEL !== "waha") throw new Error("OTP_CHANNEL belum diatur");
  await post(`${env.WAHA_URL}/api/sendText`, { "x-api-key": env.WAHA_API_KEY ?? "" }, {
    session: env.WAHA_SESSION ?? "default", chatId: `${to}@c.us`,
    text: `${code} adalah kode masuk Begawe. Berlaku 5 menit. Jangan berikan kode ini ke siapa pun.`,
  });
}
