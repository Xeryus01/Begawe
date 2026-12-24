import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ConfirmButton, ListState, PriceStepper, PrimaryButton } from '@/ui';

test('tombol yang sedang memproses tidak menjalankan ulang, dan cukup besar untuk disentuh', async () => {
  const f = jest.fn();
  await render(<PrimaryButton label="Pesan" busy onPress={f} />);
  const b = screen.getByRole('button');
  await fireEvent.press(b); expect(f).not.toHaveBeenCalled();
  expect(StyleSheet.flatten(b.props.style).minHeight).toBeGreaterThanOrEqual(48);
});
test.each(['error', 'offline'] as const)('daftar gagal (%s) menawarkan Coba lagi', async (state) => {
  const f = jest.fn(); await render(<ListState state={state} emptyText="" onRetry={f} />);
  await fireEvent.press(screen.getByText('Coba lagi')); expect(f).toHaveBeenCalledTimes(1);
});
test('membatalkan butuh dua ketukan', async () => {
  const f = jest.fn(); await render(<ConfirmButton label="Batalkan" ask="Yakin?" onPress={f} />);
  await fireEvent.press(screen.getByText('Batalkan')); expect(f).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Yakin?')); expect(f).toHaveBeenCalledTimes(1);
});
test('harga tidak turun di bawah 5000', async () => {
  const f = jest.fn(); await render(<PriceStepper value={5000} onChange={f} />);
  await fireEvent.press(screen.getByLabelText('Kurangi Rp5.000')); expect(f).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Tambah Rp5.000')); expect(f).toHaveBeenCalledWith(10000);
});
