import { useEffect, useState } from 'react';
import { toAppError } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { ask, rpc, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { useLoad } from '@/lib/useLoad';
import { ErrorText, H1, ListState, PrimaryButton, Screen, T } from '@/ui';
import { loadCatalog, PriceCard } from '@/ui/Prices';
type Prices = Record<string, number | undefined>;
export default function Harga() {
  const uid = useSession().session?.user.id, [mine, setMine] = useState<Prices>({}), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const { data, state, reload } = useLoad(async () => { const [c, p] = await Promise.all([loadCatalog(), uid ? ask<{ service_id: string; price: number }[]>(supabase.from('provider_prices').select('service_id, price').eq('provider_id', uid).eq('active', true)) : []]); return { ...c, saved: Object.fromEntries(p.map((x) => [x.service_id, x.price])) as Prices }; }, [uid]);
  useEffect(() => { if (data) setMine(data.saved); }, [data]);
  const changed = data ? data.services.filter((s) => mine[s.id] !== data.saved[s.id]) : [];
  async function save() { setBusy(true); setErr(null); try { for (const s of changed) { const v = mine[s.id]; await (v === undefined ? rpc('remove_price', { p_service_id: s.id }) : rpc('set_price', { p_service_id: s.id, p_price: v })); } } catch (e) { setErr(toAppError(e).message); } finally { await reload(); setBusy(false); } }
  return <Screen back={false} footer={changed.length ? <><ErrorText text={err} /><PrimaryButton label="Simpan harga" busy={busy} disabled={changed.some((s) => (mine[s.id] ?? 5000) < 5000)} onPress={save} /></> : undefined}>
    <H1>Harga Anda</H1><T c={C.muted}>Harga sudah termasuk ongkos datang. Pesanan yang sudah masuk tidak ikut berubah.</T>
    <ListState state={state} empty={!data?.services.length} emptyText="Belum ada paket jasa." onRetry={reload}>{data?.cats.map((c) => data.services.filter((s) => s.category_id === c.id).map((s) => <PriceCard key={s.id} s={s} percent={data.percent} value={mine[s.id]} onChange={(v) => setMine({ ...mine, [s.id]: v })} />))}</ListState>
  </Screen>;
}
