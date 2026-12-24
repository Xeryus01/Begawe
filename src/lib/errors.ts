const TEXT: Record<string, string> = {
  auth_required: 'Masuk dulu, lalu lanjutkan.',
  forbidden: 'Halaman ini bukan untuk akun Anda. Kembali ke beranda.',
  not_found: 'Datanya sudah tidak ada. Kembali dan muat ulang.',
  phone_required: 'Tambahkan nomor WhatsApp di Akun, lalu daftar lagi.',
  name_required: 'Isi nama Anda dulu.',
  already_verified: 'Akun Anda sudah terverifikasi. Buka halaman kerja.',
  not_provider: 'Daftar sebagai penyedia dulu.',
  not_verified: 'Akun masih diperiksa. Kami kabari begitu disetujui.',
  invalid_price: 'Harga minimal Rp1.000. Ubah harganya, lalu coba lagi.',
  photos_required: 'Fotonya belum lengkap. Tambahkan foto, lalu kirim lagi.',
  photo_required: 'Ambil foto hasil dulu, lalu tekan selesai.',
  reason_required: 'Tulis alasannya dulu.',
  location_required: 'Lokasi belum ada. Nyalakan GPS atau pilih kecamatan.',
  service_unavailable: 'Jasa ini sedang ditutup. Pilih jasa lain.',
  provider_unavailable: 'Penyedia ini baru saja tidak tersedia. Pilih yang lain.',
  price_changed: 'Harga baru saja berubah. Lihat harga terbaru, lalu pesan lagi.',
  own_service: 'Ini jasa Anda sendiri. Pilih penyedia lain.',
  address_required: 'Isi alamat atau patokan rumah dulu.',
  invalid_time: 'Jamnya sudah lewat. Pilih jam lain.',
  invalid_transition: 'Statusnya sudah berubah. Kami muat ulang untuk Anda.',
  too_late: 'Waktu menjawab sudah habis. Tunggu pesanan berikutnya.',
  payment_not_test: 'Pembayaran belum dibuka. Hubungi Bantuan.',
  too_many_providers: 'Pilih paling banyak 3 penyedia.',
  danger_symptom: 'Ini berbahaya. Matikan listrik, menjauh, lalu hubungi petugas.',
  no_visit_price: 'Isi harga kunjungan cek di menu Harga dulu.',
  invalid_stars: 'Pilih 1 sampai 5 bintang.',
  already_reviewed: 'Anda sudah memberi bintang. Terima kasih.',
  otp_limit: 'Terlalu sering meminta kode. Tunggu 1 menit. Bila masih belum bisa, coba 15 menit lagi.',
  otp_failed: 'Kode belum terkirim. Coba lagi, atau masuk dengan Google.',
  otp_wrong: 'Kode salah atau sudah kedaluwarsa. Periksa lagi atau kirim ulang.',
  offline: 'Tidak ada internet. Sambungkan, lalu coba lagi.',
};
export const errorText = (code: string) => TEXT[code] ?? 'Belum berhasil. Tekan untuk coba lagi.';
export class AppError extends Error { constructor(public code: string) { super(errorText(code)); } }
export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  const m = String((e as { message?: string })?.message ?? e);
  return new AppError(m in TEXT ? m : /network|fetch|timed? ?out|abort/i.test(m) ? 'offline' : 'unknown');
}
