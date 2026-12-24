const TEXT: Record<string, [string, string, "pesanan" | "pekerjaan" | "thread"]> = {
  order_new: ["Ada pesanan baru", "Buka untuk terima atau lewati.", "pekerjaan"],
  order_accepted: ["Penyedia siap, silakan bayar", "Bayar supaya jadwalnya tidak lepas.", "pesanan"],
  order_declined: ["Penyedia sibuk, pilih yang lain", "Pesanan Anda masih tersimpan.", "pesanan"],
  order_scheduled: ["Pesanan sudah dibayar", "Alamat lengkap sudah terbuka.", "pekerjaan"],
  offer_accepted: ["Harga Anda dipilih", "Menunggu client membayar.", "pekerjaan"],
  order_on_the_way: ["Penyedia sedang menuju lokasi", "Pantau posisinya di peta.", "pesanan"],
  order_done: ["Pekerjaan selesai, cek hasilnya", "Tekan Sudah beres bila sesuai.", "pesanan"],
  order_cancelled: ["Pesanan dibatalkan", "Buka untuk melihat rinciannya.", "pesanan"],
  confirm_reminder: ["Jangan lupa cek hasil pekerjaan", "Pesanan selesai otomatis setelah 48 jam.", "pesanan"],
  inquiry_new: ["Ada yang minta cek harga", "Lihat fotonya, lalu kirim harga.", "thread"],
  offer_new: ["Harga sudah masuk", "Buka untuk melihat dan memilih.", "thread"],
  message_new: ["Pesan baru", "Buka percakapan.", "thread"],
};
export const KINDS = Object.keys(TEXT);
export function buildMessage(kind: string, refId: string) {
  const [title, body, path] = TEXT[kind] ?? ["Kabar dari Begawe", "Buka app untuk melihat.", "pesanan"];
  return { title, body, url: `/${path}/${refId}` };
}
