import { router } from 'expo-router';
import { formatTime } from '@/lib/format';
import { ask, people, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { useLoad } from '@/lib/useLoad';
import { Card, Chip, H1, ListState, T } from '@/ui';
export default function Bantuan() {
  const { data, state, reload } = useLoad(async () => {
    const t = await ask<{ id: string; client_id: string; messages: { sender_id: string; body: string | null; created_at: string }[] }[]>(supabase.from('threads').select('id, client_id, messages(sender_id, body, created_at)').eq('kind', 'help').order('created_at', { referencedTable: 'messages', ascending: false }).limit(1, { referencedTable: 'messages' }).limit(200));
    const list = t.filter((x) => x.messages.length).sort((a, b) => Number(b.messages[0].sender_id === b.client_id) - Number(a.messages[0].sender_id === a.client_id) || Date.parse(b.messages[0].created_at) - Date.parse(a.messages[0].created_at));
    return { list, who: await people(list.map((x) => x.client_id)) };
  }, []);
  return <><H1>Bantuan</H1><ListState state={state} empty={!data?.list.length} emptyText="Belum ada yang meminta bantuan." onRetry={reload}>{data?.list.map((x) => <Card key={x.id} style={{ maxWidth: 620 }} label={data.who[x.client_id]?.full_name} onPress={() => router.push(`/thread/${x.id}`)}>{x.messages[0].sender_id === x.client_id ? <Chip warn>Belum dibalas</Chip> : null}<T w={700}>{data.who[x.client_id]?.full_name || 'Tanpa nama'}</T><T numberOfLines={2}>{x.messages[0].body ?? 'Foto'}</T><T s={13} c={C.muted}>{formatTime(x.messages[0].created_at)}</T></Card>)}</ListState></>;
}
