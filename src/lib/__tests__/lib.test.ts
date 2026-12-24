import { userStatus, providerAction } from '../orderStatus';
import { formatRupiah, formatDistance, formatTime } from '../format';
import { containsContact } from '../contact';
import { normalizePhone } from '../phone';
import { errorText } from '../errors';

test('status rinci menjadi kata sederhana', () => {
  expect(userStatus('awaiting_provider')).toBe('Mencari');
  expect(userStatus('awaiting_payment')).toBe('Terjadwal');
  expect(userStatus('scheduled')).toBe('Terjadwal');
  expect(userStatus('on_the_way')).toBe('Dikerjakan');
  expect(userStatus('arrived')).toBe('Dikerjakan');
  expect(userStatus('awaiting_confirmation')).toBe('Selesai');
  expect(userStatus('cancelled')).toBe('Dibatalkan');
  expect(userStatus('expired')).toBe('Kedaluwarsa');
  expect(userStatus('disputed')).toBe('Dibantu admin');
});
test('penyedia punya satu tombol per tahap', () => {
  expect(providerAction('scheduled')).toEqual({ label: 'Berangkat', needsPhoto: false });
  expect(providerAction('on_the_way')).toEqual({ label: 'Saya sudah tiba', needsPhoto: false });
  expect(providerAction('arrived')).toEqual({ label: 'Foto hasil dan selesai', needsPhoto: true });
  expect(providerAction('completed')).toBeNull();
});
test('format uang, jarak, dan waktu WIB', () => {
  expect(formatRupiah(150000)).toBe('Rp150.000');
  expect(formatDistance(500)).toBe('± 0,5 km');
  expect(formatDistance(3000)).toBe('± 3 km');
  expect(formatTime('2026-12-24T02:00:00Z')).toBe('Kam, 24 Des 09.00');
  expect(formatTime('2026-12-31T18:30:00Z')).toBe('Jum, 1 Jan 01.30');
});
test('nomor dan tautan di chat dikenali', () => {
  expect(containsContact('wa saya 0812-3456-7890')).toBe(true);
  expect(containsContact('+62 812 3456 7890')).toBe(true);
  expect(containsContact('buka wa.me/628123')).toBe(true);
  expect(containsContact('harganya 150.000 untuk 2 unit')).toBe(false);
  expect(containsContact('Rp1.500.000 sampai Rp2.000.000')).toBe(false);
});
test('nomor HP dirapikan ke +62', () => {
  expect(normalizePhone('0812-3456-7890')).toBe('+6281234567890');
  expect(normalizePhone('62 812 3456 7890')).toBe('+6281234567890');
  expect(normalizePhone('81234567890')).toBe('+6281234567890');
  expect(normalizePhone('0717')).toBeNull();
});
test('pesan gagal menyebut langkah berikutnya', () => {
  expect(errorText('price_changed')).toBe('Harga baru saja berubah. Lihat harga terbaru, lalu pesan lagi.');
  expect(errorText('apa_saja')).toBe('Belum berhasil. Tekan untuk coba lagi.');
});
test('semua kode kesalahan dari database punya terjemahan', () => {
  const fs = require('fs'), path = require('path');
  const dir = path.join(__dirname, '../../../supabase/migrations');
  const sql = fs.readdirSync(dir).map((f: string) => fs.readFileSync(path.join(dir, f), 'utf8')).join();
  const codes = [...new Set([...sql.matchAll(/private\.fail\('(\w+)'\)/g)].map((m) => m[1]))];
  expect(codes.length).toBeGreaterThan(20);
  expect(codes.filter((c) => errorText(c) === errorText('apa_saja'))).toEqual([]);
});
