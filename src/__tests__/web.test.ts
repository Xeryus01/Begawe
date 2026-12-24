import { startSharing, stopSharing } from '@/features/tracking/shareLocation.web';
import { AppError } from '@/lib/errors';
import { rpc } from '@/lib/supabase';
import { readPoint } from '@/ui/mapPage';
jest.mock('@/lib/supabase', () => ({ rpc: jest.fn() }));
const call = rpc as jest.Mock, clear = jest.fn(); let ok: (p: unknown) => void, no: (e: unknown) => void;
const at = { coords: { latitude: -2.1, longitude: 106.1, accuracy: 8 } }, tick = () => new Promise((r) => setImmediate(r));
beforeEach(async () => { Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: { watchPosition: (a: typeof ok, b: typeof no) => { ok = a; no = b; return 7; }, clearWatch: clear } }); await stopSharing(); clear.mockClear(); call.mockReset().mockResolvedValue(true); });
const begin = async (id: string) => { const p = startSharing(id); await tick(); return p; };

test('web: titik terkirim, tidak lebih sering dari 5 detik', async () => {
  const p = startSharing('o'); await tick(); ok(at); ok(at); expect(await p).toBe('on');
  expect(call).toHaveBeenCalledTimes(1); expect(call.mock.calls[0]).toEqual(['share_location', { p_order_id: 'o', p_lat: -2.1, p_lng: 106.1, p_accuracy: 8 }]);
});
test('web: izin ditolak', async () => { const p = startSharing('o'); await tick(); no({ code: 1 }); expect(await p).toBe('denied'); expect(clear).toHaveBeenCalledWith(7); });
test('web: berhenti saat server bilang tiba atau akun keluar, tetap jalan saat sinyal hilang', async () => {
  for (const [r, stop] of [[() => call.mockResolvedValue(false), 1], [() => call.mockRejectedValue(new AppError('auth_required')), 1], [() => call.mockRejectedValue(new AppError('offline')), 0]] as const) {
    await stopSharing(); clear.mockClear(); r(); void begin('o'); await tick(); ok(at); await tick(); expect(clear).toHaveBeenCalledTimes(stop);
  }
});
test('web: pekerjaan lain tidak menghentikan', async () => { void begin('jalan'); await tick(); await stopSharing('lain'); expect(clear).not.toHaveBeenCalled(); });
test('titik dari peta diperiksa', () => { expect(readPoint('{"lat":1,"lng":2}')).toEqual({ lat: 1, lng: 2 }); expect(readPoint('{"lat":"x"}')).toBeNull(); expect(readPoint('bukan json')).toBeNull(); });
