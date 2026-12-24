import { ask, supabase } from '@/lib/supabase';
import { formatRupiah } from '@/lib/format';
import type { Category, Service } from '@/lib/types';
import { C } from '@/lib/theme';
import { Card, KV, LinkButton, PriceStepper, PrimaryButton, T } from './index';
export type Catalog = { cats: Category[]; services: Service[]; percent: number };
export async function loadCatalog(): Promise<Catalog> {
  const [cats, services, s] = await Promise.all([ask<Category[]>(supabase.from('categories').select('*').eq('is_open', true).order('sort')), ask<Service[]>(supabase.from('services').select('*').eq('active', true).order('is_visit').order('name')), ask<{ commission_percent: number }>(supabase.from('app_settings').select('commission_percent').single())]);
  return { cats, services, percent: s.commission_percent };
}
export const PriceCard = ({ s, value, percent, onChange }: { s: Service; value: number | undefined; percent: number; onChange: (n: number | undefined) => void }) => (
  <Card on={value !== undefined}><T s={16} w={700}>{s.name}</T><T s={14} c={C.muted}>{s.scope}</T>
    {value === undefined ? <PrimaryButton tone="white" label="Saya bisa mengerjakan ini" onPress={() => onChange(s.is_visit ? 40000 : 85000)} />
      : <><PriceStepper value={value} onChange={onChange} /><KV k="Anda terima bersih" v={formatRupiah(value - Math.round(value * percent / 100))} /><LinkButton label="Tidak mengerjakan ini" c={C.muted} onPress={() => onChange(undefined)} /></>}</Card>
);
