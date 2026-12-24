export type Row = { id: string; sender_id: string; body: string | null; photo_path: string | null; created_at: string };
export type Local = { id: string; body?: string; photoUri?: string; created_at: string; state: 'sending' | 'failed' };
export type ChatItem = { id: string; mine: boolean; body: string | null; photo_path: string | null; photoUri?: string; created_at: string; state: 'sending' | 'sent' | 'failed' };
export function merge(rows: Row[], local: Local[], me: string): ChatItem[] {
  const known = new Set(rows.map((r) => r.id));
  return [
    ...rows.map((r) => ({ id: r.id, mine: r.sender_id === me, body: r.body, photo_path: r.photo_path, created_at: r.created_at, state: 'sent' as const })),
    ...local.filter((l) => !known.has(l.id)).map((l) => ({ id: l.id, mine: true, body: l.body ?? null, photo_path: null, photoUri: l.photoUri, created_at: l.created_at, state: l.state })),
  ].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
// App bisa tertutup di tengah pengiriman, jadi yang tersisa dianggap gagal dan boleh dicoba lagi dengan id yang sama.
export function restore(raw: string | null): Local[] {
  try { return (JSON.parse(raw ?? '[]') as Local[]).map((l) => ({ ...l, state: 'failed' })); } catch { return []; }
}
