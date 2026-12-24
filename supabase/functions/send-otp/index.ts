import { createClient } from "npm:@supabase/supabase-js@2";
import { handle } from "./handler.ts";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve((req) => handle(req, Deno.env.toObject(), async (p_phone) => (await db.rpc("otp_allowed", { p_phone })).data === true));
