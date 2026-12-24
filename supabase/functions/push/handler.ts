import { buildMessage } from "./message.ts";
import { same } from "../_shared/same.ts";
type Ticket = { status: string; details?: { error?: string } };
type Row = { id: number; user_id: string; kind: string; ref_id: string };
export type Deps = {
  secret: string; claim: (id: number) => Promise<boolean>; tokens: (user: string) => Promise<string[]>;
  drop: (token: string) => Promise<void>; post: (messages: unknown[]) => Promise<Ticket[]>;
};
export async function handle(req: Request, d: Deps) {
  if (!same(req.headers.get("x-webhook-secret") ?? "", d.secret)) return new Response("", { status: 401 });
  const { record } = await req.json() as { record: Row };
  // Baris ditandai terkirim lebih dulu: webhook yang diulang tidak boleh membunyikan HP dua kali.
  if (!await d.claim(record.id)) return new Response("sudah");
  const tokens = await d.tokens(record.user_id);
  if (!tokens.length) return new Response("tanpa token");
  const { title, body, url } = buildMessage(record.kind, record.ref_id);
  const tickets = await d.post(tokens.map((to) => ({ to, title, body, data: { url }, sound: "default", priority: "high", channelId: "pesanan" })));
  await Promise.all(tickets.map((t, i) => t.details?.error === "DeviceNotRegistered" ? d.drop(tokens[i]) : null));
  return new Response("ok");
}
