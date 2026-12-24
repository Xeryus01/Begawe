import type { OrderStatus } from './types';
const WORDS: Record<OrderStatus, string> = {
  awaiting_provider: 'Mencari', awaiting_payment: 'Terjadwal', scheduled: 'Terjadwal', on_the_way: 'Dikerjakan', arrived: 'Dikerjakan',
  awaiting_confirmation: 'Selesai', completed: 'Selesai', cancelled: 'Dibatalkan', expired: 'Kedaluwarsa', disputed: 'Dibantu admin',
};
export const userStatus = (s: OrderStatus) => WORDS[s];
export const isOver = (s: OrderStatus) => s === 'completed' || s === 'cancelled' || s === 'expired';
export function providerAction(s: OrderStatus): { label: string; needsPhoto: boolean } | null {
  if (s === 'scheduled') return { label: 'Berangkat', needsPhoto: false };
  if (s === 'on_the_way') return { label: 'Saya sudah tiba', needsPhoto: false };
  if (s === 'arrived') return { label: 'Foto hasil dan selesai', needsPhoto: true };
  return null;
}
