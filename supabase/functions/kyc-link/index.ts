import { createClient } from "npm:@supabase/supabase-js@2";
import { withCors } from "../_shared/cors.ts";
Deno.serve(withCors(async (req) => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { authorization: req.headers.get("authorization") ?? "" } } });
  const { user_id } = await req.json();
  // open_kyc memeriksa admin dan menulis catatan akses; tanpa catatan, tidak ada tautan.
  const { data, error } = await caller.rpc("open_kyc", { p_user_id: user_id });
  if (error) return Response.json({ error: error.message }, { status: error.message === "forbidden" ? 403 : 500 });
  if (!data?.[0]) return Response.json({ error: "not_found" }, { status: 404 });
  const files = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!).storage.from("kyc");
  const [a, b] = await Promise.all([files.createSignedUrl(data[0].ktp_path, 60), files.createSignedUrl(data[0].selfie_path, 60)]);
  if (a.error || b.error) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json({ ktp_url: a.data.signedUrl, selfie_url: b.data.signedUrl });
}));
