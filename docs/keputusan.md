# Keputusan saat membangun

Penyimpangan dari rencana dan risikonya bila ternyata salah.

| Keputusan | Alasan | Bila salah |
| --- | --- | --- |
| Nomor HP tidak disimpan di `profiles`, hanya di Auth | `profiles` terbaca lawan transaksi, jadi nomor bisa bocor | perlu fungsi khusus admin untuk melihat nomor |
| Jarak dihitung dari titik penyedia yang disamarkan | mencegah lokasi rumah ditebak dari banyak pencarian | jarak meleset sampai sekitar 400 m |
| `advance_order` meminta status yang dilihat penyedia | ketukan ganda tidak melompati tahap | tidak ada |
| Penyedia yang tidak menjawab 10 menit dilepas otomatis | client bisa langsung memilih yang lain | penyedia yang lambat kehilangan pesanan |
| Admin wajib punya email | autentikator Supabase gagal untuk akun yang hanya punya nomor HP | admin harus menghubungkan Google |
| Titik kecamatan sementara memakai titik kota | koordinat resmi tidak ditemukan | jarak tanpa GPS tidak akurat sampai diganti |
| Tipe data ditulis tangan, bukan dibuat otomatis | pembuat tipe butuh Docker | kolom baru harus ditambah di dua tempat |
| Tidak ada foto orang buatan AI di app | hanya foto asli pengguna yang boleh tampil | tidak ada |
