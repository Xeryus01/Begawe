export const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type" };
export const withCors = (f: (r: Request) => Promise<Response>) => async (r: Request) => {
  if (r.method === "OPTIONS") return new Response(null, { headers: cors });
  const out = await f(r); for (const [k, v] of Object.entries(cors)) out.headers.set(k, v); return out;
};
