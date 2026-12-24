import { createClient } from "npm:@supabase/supabase-js@2";
import { handle } from "./handler.ts";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve((req) => handle(req, {
  secret: Deno.env.get("PUSH_WEBHOOK_SECRET") ?? "",
  claim: async (id) => ((await db.from("notifications").update({ sent_at: new Date().toISOString() }).eq("id", id).is("sent_at", null).select("id")).data ?? []).length === 1,
  tokens: async (user) => ((await db.from("push_tokens").select("token").eq("user_id", user)).data ?? []).map((r) => r.token),
  drop: async (token) => { await db.from("push_tokens").delete().eq("token", token); },
  post: async (messages) => (await (await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(messages) })).json()).data ?? [],
}));
