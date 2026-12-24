import { act, renderHook } from '@testing-library/react-native';
import { useCreateOrder, type OrderInput } from '@/features/order/useCreateOrder';
import { AppError } from '@/lib/errors';
import { rpc } from '@/lib/supabase';
import { sortReplies, type Reply } from '../../app/cek/hasil/[inquiryId]';
import { slots } from '../../app/pilih/[categoryId]';
jest.mock('@/lib/supabase', () => ({ rpc: jest.fn(), ask: jest.fn(), supabase: {}, people: jest.fn(), avatarUrl: jest.fn() }));
const call = rpc as jest.Mock;
const input: OrderInput = { serviceId: 's', providerId: 'p', price: 85000, lat: 0, lng: 0, district: '', address: 'x', scheduledAt: null };
beforeEach(() => call.mockReset());

test('coba lagi setelah gagal jaringan memakai id yang sama', async () => {
  call.mockRejectedValueOnce(new AppError('offline')).mockResolvedValueOnce('ok');
  const { result } = await renderHook(() => useCreateOrder());
  await act(async () => { await result.current.submit(input).catch(() => {}); });
  await act(async () => { await result.current.submit(input); });
  expect(call.mock.calls[0][1].p_id).toMatch(/^[\da-f-]{36}$/);
  expect(call.mock.calls[0][1].p_id).toBe(call.mock.calls[1][1].p_id);
});
test('memilih penyedia lain memakai id baru', async () => {
  call.mockRejectedValue(new AppError('offline'));
  const { result } = await renderHook(() => useCreateOrder());
  await act(async () => { await result.current.submit(input).catch(() => {}); await result.current.submit({ ...input, providerId: 'q' }).catch(() => {}); });
  expect(call.mock.calls[0][1].p_id).not.toBe(call.mock.calls[1][1].p_id);
});
test('ketukan ganda hanya mengirim sekali', async () => {
  let done: (v: string) => void = () => {}; call.mockReturnValue(new Promise((r) => { done = r; }));
  const { result } = await renderHook(() => useCreateOrder());
  await act(async () => { const a = result.current.submit(input), b = result.current.submit(input); done('ok'); expect(await b).toBeNull(); expect(await a).toBe('ok'); });
  expect(call).toHaveBeenCalledTimes(1);
});
test('pilihan jam selalu di masa depan dan memakai WIB', () => {
  const s = slots(Date.parse('2026-12-24T01:30:00Z')); // 08.30 WIB
  expect(s.map((x) => x.label)).toEqual(['Sekarang', 'Kam, 24 Des 13.00', 'Kam, 24 Des 16.00', 'Jum, 25 Des 09.00']);
});
test('harga cek urut termurah, lalu yang perlu datang, lalu yang belum menjawab', () => {
  const r = (thread: string, amount?: number, is_visit = false) => ({ thread, name: '', photo: null, offer: amount ? { amount, is_visit } : null }) as Reply;
  expect(sortReplies([r('diam'), r('datang', 40000, true), r('mahal', 140000), r('murah', 120000)]).map((x) => x.thread)).toEqual(['murah', 'mahal', 'datang', 'diam']);
});
