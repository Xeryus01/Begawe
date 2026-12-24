import { useState } from 'react';
import { toAppError } from '@/lib/errors';
import { ask, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Category, Service } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';
import { Card, ErrorText, Field, H1, LinkButton, ListState, PrimaryButton, Row, T } from '@/ui';
// Paket tidak pernah dihapus, hanya ditutup, karena pesanan lama masih menunjuk ke sana.
export default function Paket() {
  const { data, state, reload } = useLoad(async () => { const [cats, services] = await Promise.all([ask<Category[]>(supabase.from('categories').select('*').order('sort')), ask<Service[]>(supabase.from('services').select('*').order('name'))]); return { cats, services }; }, []);
  const [add, setAdd] = useState<string | null>(null), [name, setName] = useState(''), [scope, setScope] = useState(''), [err, setErr] = useState<string | null>(null);
  const act = async (p: PromiseLike<{ data: unknown; error: unknown }>) => { setErr(null); try { await ask(p); setAdd(null); setName(''); setScope(''); } catch (e) { setErr(toAppError(e).message); } await reload(); };
  return <><H1>Jasa dan paket</H1><ErrorText text={err} /><ListState state={state} empty={!data?.cats.length} emptyText="Belum ada kategori." onRetry={reload}>{data?.cats.map((c) => <Card key={c.id} style={{ maxWidth: 620 }}>
    <Row><T s={18} w={800} style={{ flex: 1 }}>{c.name}</T><LinkButton label={c.is_open ? 'Tutup kategori' : 'Buka kategori'} c={c.is_open ? C.red : C.green} onPress={() => act(supabase.from('categories').update({ is_open: !c.is_open }).eq('id', c.id))} /></Row>
    {data.services.filter((s) => s.category_id === c.id).map((s) => <Row key={s.id}><T style={{ flex: 1 }} w={600} c={s.active ? C.ink : C.muted}>{s.name}{s.active ? '' : ' (ditutup)'}</T><LinkButton label={s.active ? 'Tutup' : 'Buka'} onPress={() => act(supabase.from('services').update({ active: !s.active }).eq('id', s.id))} /></Row>)}
    {add === c.id ? <><Field label="Nama paket" value={name} onChangeText={setName} placeholder="Contoh: Cuci AC split, 1 unit" /><Field label="Yang termasuk" value={scope} onChangeText={setScope} /><PrimaryButton label="Simpan paket" disabled={!name.trim()} onPress={() => act(supabase.from('services').insert({ category_id: c.id, name: name.trim(), scope: scope.trim() }))} /></> : <LinkButton label="Tambah paket" onPress={() => setAdd(c.id)} />}</Card>)}</ListState></>;
}
