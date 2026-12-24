import { Link } from 'expo-router';
import { useState } from 'react';
import { toAppError } from '@/lib/errors';
import { formatRupiah, formatTime } from '@/lib/format';
import { ask, people, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Order } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, ErrorText, Field, H1, LinkButton, ListState, Photo, PrimaryButton, Row, T } from '@/ui';
type D = { id: string; reason: string; opened_by: string; created_at: string; order: Order & { threads: { id: string }[] | { id: string } | null } };
export default function Masalah() {
  const { data, state, reload } = useLoad(async () => { const d = await ask<D[]>(supabase.from('disputes').select('id, reason, opened_by, created_at, order:orders(*, threads!threads_order_id_fkey(id))').is('resolved_at', null).order('created_at')); return { d, who: await people(d.flatMap((x) => [x.order.client_id, x.order.provider_id])) }; }, []);
  return <><H1>Masalah</H1><T c={C.muted}>Baca chat dan foto kedua pihak sebelum memutus. Keputusan tidak bisa diubah.</T><ListState state={state} empty={!data?.d.length} emptyText="Tidak ada masalah terbuka." onRetry={reload}>{data?.d.map((d) => <Satu key={d.id} d={d} name={(id) => data.who[id ?? '']?.full_name ?? ''} done={reload} />)}</ListState></>;
}
export function Satu({ d, name, done }: { d: D; name: (id: string | null) => string; done: () => void }) {
  const [note, setNote] = useState(''), [pick, setPick] = useState<'complete' | 'cancel' | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), t = Array.isArray(d.order.threads) ? d.order.threads[0] : d.order.threads;
  const go = async () => { setBusy(true); setErr(null); try { await rpc('resolve_dispute', { p_dispute_id: d.id, p_outcome: pick, p_note: note }); done(); } catch (e) { setErr(toAppError(e).message); } finally { setBusy(false); } };
  return <Card style={{ maxWidth: 620 }}><T s={17} w={700}>{d.order.title}, {formatRupiah(d.order.price)}</T><T s={14} c={C.muted}>Client {name(d.order.client_id)}. Penyedia {name(d.order.provider_id)}. Dilaporkan {name(d.opened_by)}, {formatTime(d.created_at)}</T><T s={16}>{d.reason}</T>
    {d.order.proof_photo_path ? <Photo path={d.order.proof_photo_path} label="Foto hasil" style={{ width: 280, height: 200 }} /> : null}{t ? <Link href={`/thread/${t.id}`}><T w={700} c={C.green}>Buka chat</T></Link> : null}
    <Field label="Catatan keputusan" value={note} onChangeText={setNote} multiline /><ErrorText text={err} />
    {pick ? <><T w={700}>{pick === 'complete' ? `Teruskan ${formatRupiah(d.order.provider_net)} ke penyedia?` : `Batalkan dan kembalikan ${formatRupiah(d.order.price)} ke client?`}</T><PrimaryButton label="Ya, putuskan" busy={busy} onPress={go} /><LinkButton label="Kembali" onPress={() => setPick(null)} /></> : <Row><PrimaryButton style={{ flex: 1 }} label="Pekerjaan sesuai" disabled={!note.trim()} onPress={() => setPick('complete')} /><PrimaryButton style={{ flex: 1 }} tone="white" label="Batalkan pesanan" disabled={!note.trim()} onPress={() => setPick('cancel')} /></Row>}</Card>;
}
