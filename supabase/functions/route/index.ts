import { createClient } from "npm:@supabase/supabase-js@2";
import { withCors } from "../_shared/cors.ts";
import { handle } from "./handler.ts";
const url = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(withCors((req) => {
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { authorization: req.headers.get("authorization") ?? "" } } });
  return handle(req, {
    begin: async (p_order_id, p_force) => (await caller.rpc("begin_route", { p_order_id, p_force })).data?.[0] ?? null,
    save: async (p_order_id, p_route, p_meters, p_seconds) => { await admin.rpc("save_route", { p_order_id, p_route, p_meters, p_seconds }); },
    key: Deno.env.get("GOOGLE_ROUTES_KEY") ?? "", fetch,
  });
}));
