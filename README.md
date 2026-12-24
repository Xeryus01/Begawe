# Begawe

Semua jasa, satu tempat. App yang mempertemukan orang yang butuh jasa dengan orang yang siap mengerjakannya, dimulai dari Pangkalpinang. Tahap 1 belum memakai uang asli: tombol bayar bertanda "uji coba".

- `app/`: layar client, penyedia (`penyedia/`, `pekerjaan/`), dan panel admin web (`admin/`)
- `src/`: komponen, pustaka, dan fitur (pesanan, chat, lokasi)
- `supabase/`: tabel, aturan akses, fungsi, dan tesnya. Semua perubahan status dan uang hanya lewat fungsi database.

## Menjalankan di komputer

Perlu Node 22 dan Docker.

```bash
npm ci
export SEND_SMS_HOOK_SECRET="v1,whsec_$(openssl rand -base64 32)"
npx supabase start            # mencetak API URL dan kunci publishable/anon
cp .env.example .env          # isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_KEY
npx expo start
```

Nomor uji lokal: `0811 0000 001` sampai `005`, kodenya `123456`. Di HP, pakai alamat IP komputer, bukan `127.0.0.1`. Peta dan lokasi saat layar terkunci butuh development build (`npx expo run:android`), bukan Expo Go.

## Menguji

| Perintah | Yang diuji |
| --- | --- |
| `npm test` | logika dan perilaku layar |
| `npm run fn:test` | fungsi server (kode WhatsApp, notifikasi, rute) |
| `npx supabase test db` | aturan database di Supabase asli |
| `npm run db:test` | sama, di PostgreSQL biasa tanpa Docker |
| `npm run e2e` | satu pesanan, cek foto, dan sengketa lewat API |
| `npm run layar` | dua orang memakai app di browser, dari mencari sampai memberi bintang |

GitHub menjalankan semuanya di setiap kiriman. Gambar layarnya ada di artifact `layar`.

## Membagikan uji coba

- Web dan panel admin: Vercel membangun dari `vercel.json`. Alamat dan kunci publik Supabase ada di `.env.production`.
- Android: GitHub membuat `begawe.apk` setiap isi app berubah. Buka Actions, pilih build `apk` terbaru, lalu unduh dari Artifacts. APK ini memakai kunci debug, jadi hanya untuk uji coba.
- Peta memakai OpenStreetMap sampai `GOOGLE_MAPS_ANDROID_KEY` diisi saat membangun APK. Di web, lokasi penyedia hanya terkirim selama halamannya terbuka.

## Memasang di Supabase

Proyek "Begawe" (Singapura) sudah memuat semua migrasi, seed, dan fungsi. Langkah 2 sampai 5 bagian rahasia dan pengaturan masuk diisi di dashboard.

1. Buat proyek (region Singapura), lalu `npx supabase link` dan `npx supabase db push --include-seed`.
2. Terapkan pengaturan masuk: `npx supabase config push`. Periksa perbedaannya dulu; nomor uji (`test_otp`) dan isian Twilio palsu **tidak boleh** ikut ke produksi.
3. `npx supabase functions deploy`, lalu isi rahasia dengan `npx supabase secrets set`:

| Rahasia | Isi |
| --- | --- |
| `SEND_SMS_HOOK_SECRET` | sama dengan rahasia di Auth, Hooks, Send SMS |
| `OTP_CHANNEL` | `waha` untuk uji tertutup, `cloud` sebelum dibuka untuk umum |
| `WAHA_URL`, `WAHA_API_KEY` | server WAHA, wajib HTTPS |
| `WA_PHONE_ID`, `WA_TOKEN`, `WA_TEMPLATE` | WhatsApp Business Platform |
| `PUSH_WEBHOOK_SECRET` | sama dengan header `x-webhook-secret` pada Database Webhook |
| `GOOGLE_ROUTES_KEY` | kunci server, dibatasi ke Routes API dengan kuota harian |

4. Buat Database Webhook: tabel `notifications`, kejadian Insert, tujuan Edge Function `push`, header `x-webhook-secret`.
5. Aktifkan Google di Auth, dan tambahkan `begawe://**` serta alamat web admin ke daftar pengalihan.

## Menambah admin

Admin harus punya email (masuk dengan Google), karena verifikasi dua langkah membutuhkannya. Setelah ia masuk sekali, jalankan di SQL Editor:

```sql
insert into public.admins select id from auth.users where email = 'nama@contoh.com';
```

Lalu buka `/admin` di versi web dan ikuti penyiapan autentikator.

## Sebelum rilis

- Nama Begawe dan merek di DJKI, lalu ganti `app.begawe.sementara` di `app.config.ts`. Setelah rilis tidak bisa diubah.
- Titik kecamatan di `supabase/seed.sql`: hanya Bukit Intan yang bersumber, sisanya titik tengah kota.
- Isi paket dan gejala, serta teks keadaan darurat di `app/cek/[categoryId].tsx`.
- `docs/uji-lokasi.md` lulus di HP asli, dan `docs/uji-pengguna.md` lulus.
