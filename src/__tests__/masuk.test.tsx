import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';
import Masuk from '../../app/masuk';
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ rpc: jest.fn(), ask: jest.fn(), supabase: { auth: { signInWithOtp: jest.fn(), verifyOtp: jest.fn(), signInWithOAuth: jest.fn() } } }));
const auth = supabase.auth as unknown as Record<string, jest.Mock>;
beforeEach(() => jest.clearAllMocks());
const isi = async () => { await fireEvent.changeText(screen.getByLabelText('Nomor WhatsApp'), '0812-3456-7890'); await fireEvent.press(screen.getByText('Kirim kode ke WhatsApp')); };

test('kode gagal terkirim tetap menawarkan Google', async () => {
  auth.signInWithOtp.mockResolvedValue({ error: { message: 'hook 502', status: 502 } });
  await render(<Masuk />); await isi();
  expect(await screen.findByText(/Kode belum terkirim/)).toBeTruthy(); expect(screen.getByText('Masuk dengan Google')).toBeTruthy();
  expect(auth.signInWithOtp).toHaveBeenCalledWith({ phone: '+6281234567890' });
});
test('kode lengkap langsung diperiksa lalu kembali ke layar sebelumnya', async () => {
  auth.signInWithOtp.mockResolvedValue({ error: null }); auth.verifyOtp.mockResolvedValue({ error: null });
  await render(<Masuk />); await isi();
  await fireEvent.changeText(await screen.findByLabelText('Kode 6 angka'), '482913');
  await waitFor(() => expect(router.back).toHaveBeenCalled()); expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
});
test('kode salah: kolom dikosongkan dan ada petunjuk', async () => {
  auth.signInWithOtp.mockResolvedValue({ error: null }); auth.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired' } });
  await render(<Masuk />); await isi();
  await fireEvent.changeText(await screen.findByLabelText('Kode 6 angka'), '000000');
  expect(await screen.findByText(/Kode salah/)).toBeTruthy(); expect(router.back).not.toHaveBeenCalled();
});
test('menutup jendela Google tidak dianggap gagal', async () => {
  auth.signInWithOAuth.mockResolvedValue({ data: { url: 'https://x' }, error: null }); (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({ type: 'cancel' });
  await render(<Masuk />); await fireEvent.press(screen.getByText('Masuk dengan Google'));
  await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalled()); expect(screen.queryByRole('alert')).toBeNull(); expect(router.back).not.toHaveBeenCalled();
});
