# Begawe Tahap 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Satu pesanan jasa ke lokasi berjalan penuh dari pencarian harga sampai ulasan, termasuk cek lewat foto, chat, dan panel admin, tanpa uang asli.

**Architecture:** Satu proyek Expo (Android, iOS, panel admin web) membaca Supabase langsung sesuai RLS. Semua perubahan status pesanan, harga, dan verifikasi hanya lewat fungsi Postgres `security definer`. Chat memakai Realtime Broadcast dari database. Edge Function hanya untuk push, kode masuk WhatsApp, dan tautan KTP.

**Tech Stack:** Expo SDK 58, Expo Router, TypeScript strict, Supabase (Postgres, PostGIS, pg_cron, Auth, Realtime, Storage, Edge Functions), jest-expo, pgTAP.

**Spec:** https://claude.ai/artifact/9HK4TyXT1qUh9msQgeMsCC (disetujui 24 Desember 2026). Task 1 menyimpan salinannya di `docs/superpowers/specs/2026-12-24-marketplace-jasa-design.md`.

**Mockup:** https://claude.ai/artifact/Ge4xBaEV4uHM58FsNxACru (acuan tampilan, warna, dan teks)

## Global Constraints

- Nama tampil Begawe, dibaca hanya dari `src/lib/brand.ts` (`APP_NAME`) dan `app.json`, supaya bisa diganti di satu tempat bila nama itu tidak aman dipakai. Logo huruf "b" ada di `src/ui/Logo.tsx`; slogan "Ada yang butuh, ada yang begawe" dan penjelas "Semua jasa, satu tempat" juga di `brand.ts`. Kata "begawe" dipakai di layar awal dan tombol "Siap begawe" saja; teks lain Bahasa Indonesia.
- Warna: `#0B6F63` utama, `#FFC53D` penanda, `#12312C` teks, `#F6F8F6` latar. Huruf Plus Jakarta Sans, ikon Phosphor (MIT). Kartu memakai bayangan lembut, bukan garis tepi. Foto orang di mockup adalah buatan AI: app hanya menampilkan foto asli penyedia yang terverifikasi.
- Client: paling banyak tiga langkah untuk memesan, dua ketukan untuk pesan ulang.
- Penyedia: satu tombol utama di setiap tahap pekerjaan, tanpa mengetik.
- Teks app Bahasa Indonesia sederhana. "Settlement", "payout", dan istilah teknis tidak dipakai.
- Target sentuh minimal 48 dp, kontras WCAG AA, status tidak hanya dibedakan dengan warna.
- Setiap daftar punya tampilan kosong, memuat, gagal, dan tanpa internet. Pesan gagal menyebut langkah berikutnya.
- Tombol Bantuan ada di setiap layar client dan penyedia.
- Nilai uang `integer` rupiah. Komisi 10%, disimpan di `app_settings.commission_percent`.
- RLS aktif di semua tabel. Tidak ada `insert`, `update`, atau `delete` langsung ke `orders`, `offers`, `providers`, `reviews`, atau `disputes`.
- Setiap fungsi `security definer` memakai `set search_path = ''`, dan `execute` dicabut dari `public` lalu diberikan ke peran yang perlu saja.
- Batas waktu: penyedia menjawab 10 menit, client membayar 60 menit, konfirmasi otomatis 48 jam.
- KTP dan swafoto di bucket privat `kyc`; setiap akses admin dicatat.
- Waktu disimpan `timestamptz`, ditampilkan dalam `Asia/Jakarta`.
- Kode masuk 6 angka, berlaku 5 menit, kirim ulang setelah 60 detik, paling banyak 3 kali per nomor dalam 15 menit. Kode tidak pernah masuk log.
- Versi paket Expo selalu dipasang dengan `npx expo install`.

## Batas tahap ini

- Pembayaran disimulasikan oleh `simulate_payment`, yang hanya berjalan bila `app_settings.payment_mode = 'test'`.
- Video di chat ditunda. Data lokasi pada video tidak ikut terhapus oleh cara yang dipakai untuk foto, sedangkan spec mewajibkan data itu dihapus.
- Masuk dengan nomor HP dan kode WhatsApp (tombol utama), atau dengan Google (pilihan kedua). SMS tidak dipakai.
- Foto opsional pada pesanan biasa dikirim lewat chat setelah penyedia menerima, sehingga layar Pesan tetap ringkas.
- Rentang harga sekitar dan penalti biaya tambahan menunggu data uji coba.
- Kunjungan cek dipesan sebagai pesanan biasa dengan paket bertanda `is_visit`.

## Review Focus

1. Sinyal lemah atau ketukan ganda saat menekan Pesan: hanya satu pesanan yang terbentuk (Task 4).
2. Penyedia mengubah harga setelah client melihatnya: pesanan ditolak dengan harga baru, bukan diam-diam memakai harga lain (Task 4).
3. Izin lokasi ditolak: client tetap bisa memesan lewat pilihan kecamatan dan alamat (Task 9).
4. Client membatalkan bersamaan dengan penyedia menerima: tepat satu yang berhasil (Task 4).
5. Tukang berpindah ke Google Maps atau mengunci layar di jalan: lokasinya tetap terkirim, dan berhenti begitu ia tiba atau pesanan batal (Task 10A).
6. Aplikasi ditutup saat pesan atau foto sedang dikirim: pesan ditandai gagal dan bisa dicoba lagi tanpa duplikat (Task 11).

## Struktur berkas

| Berkas | Tanggung jawab |
| --- | --- |
| `supabase/migrations/2026122400010{1..8}_*.sql` | Skema dan fungsi, satu berkas per Task 1–7, lalu 8 untuk Task 10A |
| `supabase/tests/0{1..8}_*.test.sql` | pgTAP untuk tiap migrasi |
| `supabase/seed.sql` | Kategori, paket, dan akun uji lokal |
| `supabase/functions/push/index.ts` | Kirim notifikasi ke Expo Push |
| `supabase/functions/kyc-link/index.ts` | Tautan KTP 60 detik dan catatan akses |
| `supabase/functions/send-otp/index.ts` | Kirim kode masuk lewat WhatsApp |
| `src/lib/phone.ts` | Rapikan nomor HP ke format +62 |
| `src/lib/supabase.ts`, `src/lib/database.types.ts` | Koneksi dan tipe hasil generate |
| `src/lib/orderStatus.ts` | Status rinci menjadi kata sederhana dan tombol berikutnya |
| `src/lib/format.ts` | Rupiah, jarak, waktu |
| `src/lib/contact.ts` | Deteksi nomor telepon dan tautan |
| `src/lib/image.ts` | Pilih, perkecil, dan unggah foto |
| `src/lib/location.ts` | GPS dan pilihan kecamatan |
| `supabase/functions/route/index.ts` | Rute dan perkiraan waktu dari Google Routes |
| `src/features/tracking/` | Kirim lokasi tukang, terima di client, `TrackMap` |
| `src/features/chat/useThread.ts` | Pesan, antrean kirim, realtime |
| `src/ui/` | `Screen`, `PrimaryButton`, `Card`, `ListState`, `HelpButton` |
| `app/(client)/`, `app/(provider)/`, `app/thread/[id].tsx`, `app/admin/` | Layar |

---

### Task 1: Proyek, katalog jasa, dan akun

**Files:**
- Create: proyek Expo di akar repo, `supabase/migrations/20261224000101_catalog.sql`, `supabase/seed.sql`, salinan spec
- Test: `supabase/tests/01_catalog.test.sql`

**Interfaces:**
- Produces: tabel `profiles(id, full_name, phone, photo_path, created_at)`, `admins(user_id)`, `categories(id, name, group: 'rumah'|'digital'|'studio', is_open, sort)`, `category_interest(category_id, user_id)`, `services(id, category_id, name, scope, is_visit, active)`, `symptoms(id, category_id, label, photo_hints text[], danger boolean)`, `districts(id, name, lat, lng)`, `app_settings(id = 1, commission_percent, payment_mode)`; fungsi `public.is_admin() returns boolean`.

- [ ] **Step 1: Buat proyek**

```bash
npx create-expo-app@latest . --template blank-typescript
npx expo install expo-router expo-location expo-notifications expo-image-picker expo-image-manipulator react-native-maps @supabase/supabase-js @react-native-async-storage/async-storage expo-crypto
npx expo install jest-expo jest @testing-library/react-native @types/jest -- --save-dev
npm install --save-dev supabase && npx supabase init
```

Isi `scripts`: `test` = `jest`, `typecheck` = `tsc --noEmit`, `db:test` = `supabase test db`.

- [ ] **Step 2: Tulis tes yang gagal**

```sql
begin;
select plan(5);
select has_table('public', 'services', 'services ada');
select is((select count(*)::int from public.categories where is_open), 3, 'tiga kategori awal dibuka');
set local role anon;
select isnt_empty('select 1 from public.services', 'tamu bisa melihat jasa');
select is_empty('select 1 from public.profiles', 'tamu tidak melihat profil');
select is(public.is_admin(), false, 'tamu bukan admin');
select * from finish();
rollback;
```

- [ ] **Step 3: Jalankan dan pastikan gagal**

Run: `npx supabase start && npx supabase test db`
Expected: FAIL, `services` belum ada.

- [ ] **Step 4: Tulis migrasi dan seed**

`is_admin()` bernilai benar hanya bila `auth.uid()` ada di `admins` **dan** `auth.jwt()->>'aal' = 'aal2'`. Baris `profiles` dibuat trigger setelah insert ke `auth.users`. Pengguna hanya membaca dan mengubah profilnya sendiri.

Seed kategori terbuka: `Servis AC`, `Tukang dan listrik`, `Bersih rumah`. Belum terbuka: `Video editor`, `Web dev`, `Desain grafis`, `Foto studio`, `Foto acara`, `Video acara`. Paket sementara: `Cuci AC split, 1 unit`; `Pasang titik lampu, 1 titik`; `Bersih rumah, 2 jam`; satu paket `Kunjungan cek` per kategori dengan `is_visit = true`. Gejala: `AC tidak dingin`, `AC bocor`, `Stopkontak mati`, serta `Ada percikan atau asap` dengan `danger = true`. Tujuh kecamatan Kota Pangkalpinang masuk `districts`; koordinatnya diambil dari sumber resmi, bukan perkiraan.

- [ ] **Step 5: Jalankan sampai lulus**

Run: `npx supabase db reset && npx supabase test db`
Expected: 5 tes PASS.

- [ ] **Step 6: Commit** `git add -A && git commit -m "scaffold app and service catalog"`

---

### Task 2: Pendaftaran, harga, dan verifikasi penyedia

**Files:**
- Create: `supabase/migrations/20261224000102_providers.sql`, `supabase/functions/kyc-link/index.ts`
- Test: `supabase/tests/02_providers.test.sql`

**Interfaces:**
- Consumes: `is_admin()`, `services`
- Produces:
  - tabel `providers(user_id, verification: 'pending'|'approved'|'rejected', reject_reason, is_ready, radius_m default 10000, rating_avg, rating_count, completed_count)`, `provider_locations(user_id, point geography, updated_at)`, `provider_prices(provider_id, service_id, price, active)`, `kyc_documents(user_id, ktp_path, selfie_path)`, `kyc_access_log(admin_id, user_id, at)`
  - `submit_provider(p_ktp_path text, p_selfie_path text, p_lat float8, p_lng float8, p_prices jsonb) returns void`, dengan `p_prices` berbentuk `[{"service_id": uuid, "price": int}]`
  - `set_price(p_service_id uuid, p_price int) returns void`
  - `set_ready(p_ready boolean, p_lat float8, p_lng float8) returns void`
  - `review_provider(p_user_id uuid, p_approve boolean, p_reason text) returns void`

- [ ] **Step 1: Tulis tes yang gagal**, dengan nama dan hasil berikut:

| Tes | Hasil |
| --- | --- |
| `penyedia baru berstatus pending` | `verification = 'pending'`, `is_ready = false` |
| `pending tidak bisa siap begawe` | `throws_ok(..., 'not_verified')` |
| `harga nol atau negatif ditolak` | `throws_ok(..., 'invalid_price')` |
| `penyedia tidak bisa menyetujui diri sendiri` | `throws_ok(..., 'forbidden')` |
| `mendaftar tanpa nomor HP terverifikasi ditolak` | `throws_ok(..., 'phone_required')` |
| `penolakan tanpa alasan ditolak` | `throws_ok(..., 'reason_required')` |
| `pengguna lain tidak membaca lokasi persis` | `is_empty` pada `provider_locations` |
| `pengguna lain tidak membaca KTP` | `is_empty` pada `kyc_documents` |
| `mendaftar ulang setelah ditolak kembali pending` | `verification = 'pending'`, `reject_reason is null` |

- [ ] **Step 2: Jalankan** `npx supabase test db`. Expected: FAIL, fungsi belum ada.
- [ ] **Step 3: Tulis migrasi.** Bucket `kyc` privat; pengguna hanya mengunggah ke folder `auth.uid()` miliknya. Tidak ada kebijakan baca untuk admin di Storage, supaya semua akses melewati `kyc-link`.
- [ ] **Step 4: Tulis `kyc-link`.** `POST { user_id }` memeriksa `is_admin()` dengan token pemanggil, menulis `kyc_access_log`, lalu membalas `{ ktp_url, selfie_url }` berlaku 60 detik. Bukan admin: status 403. Pencatatan gagal: status 500 tanpa tautan.
- [ ] **Step 5: Jalankan** `npx supabase db reset && npx supabase test db`. Expected: semua PASS.
- [ ] **Step 6: Commit** `git commit -am "add provider onboarding and verification"`

---

### Task 3: Pencarian penyedia dan rekomendasi

**Files:**
- Create: `supabase/migrations/20261224000103_search.sql`
- Test: `supabase/tests/03_search.test.sql`

**Interfaces:**
- Consumes: tabel Task 2
- Produces: `search_providers(p_service_id uuid, p_lat float8, p_lng float8, p_sort text default 'recommended') returns table(provider_id uuid, name text, photo_path text, price int, distance_m int, rating numeric, rating_count int, approx_lat float8, approx_lng float8, reason text)`, bisa dipanggil `anon` dan `authenticated`. `p_sort`: `recommended`, `cheapest`, `nearest`, `rating`.

- [ ] **Step 1: Tulis tes yang gagal**

Data: A harga 80000 pada 4 km; B harga 100000 pada 1 km; C harga 60000 pada 15 km (di luar radius); D harga 50000 pada 1 km tetapi `is_ready = false`; E harga 50000 pada 1 km tetapi `pending`.

| Tes | Hasil |
| --- | --- |
| `hanya A dan B tampil` | C, D, dan E tidak ada |
| `cheapest` | A lalu B |
| `nearest` | B lalu A |
| `jarak dibulatkan ke atas per 500 m` | semua `distance_m % 500 = 0` |
| `titik disamarkan` | `approx_lat` dan `approx_lng` kelipatan 0,005 derajat, dan sama pada dua panggilan |
| `tidak mencari diri sendiri` | penyedia yang masuk tidak melihat dirinya |
| `alasan selalu terisi` | `reason` tidak null pada baris pertama |

- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Tulis fungsi.** Indeks GiST pada `provider_locations.point`, `ST_DWithin` memakai `radius_m` penyedia, `limit 20`. Skor:

```sql
0.40 * (min(price) over () ::numeric / price)
+ 0.35 * (1 - least(distance_m::numeric / radius_m, 1))
+ 0.25 * (coalesce(rating_avg, 4) / 5)
```

`reason` memilih yang pertama berlaku: `Termurah`, `Terdekat`, `Rating terbaik`, `Seimbang harga dan jarak`. Rating hanya dianggap terbaik bila `rating_count >= 3`.

- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Ukur** dengan 2.000 penyedia acak. Run: `explain analyze select * from search_providers(...)`. Expected: indeks lokasi dipakai dan waktu di bawah 500 ms.
- [ ] **Step 6: Commit** `git commit -am "add nearby provider search"`

---

### Task 4: Siklus pesanan

**Files:**
- Create: `supabase/migrations/20261224000104_orders.sql`
- Test: `supabase/tests/04_orders.test.sql`

**Interfaces:**
- Consumes: `provider_prices`, `providers`, `app_settings`
- Produces:
  - `order_status`: `awaiting_provider`, `awaiting_payment`, `scheduled`, `on_the_way`, `arrived`, `awaiting_confirmation`, `completed`, `cancelled`, `expired`, `disputed`
  - `orders(id, client_id, provider_id, service_id, offer_id, status, price, commission, provider_net, scheduled_at, district, status_since, proof_photo_path, created_at)`, `order_addresses(order_id, address, point, note)`, `order_events(id, order_id, actor_id, from_status, to_status, point, at)`
  - `create_order(p_id uuid, p_service_id uuid, p_provider_id uuid, p_price_seen int, p_lat float8, p_lng float8, p_district text, p_address text, p_scheduled_at timestamptz, p_note text) returns uuid`
  - `reassign_order(p_order_id uuid, p_provider_id uuid, p_price_seen int) returns void`
  - `respond_order(p_order_id uuid, p_accept boolean) returns void`
  - `simulate_payment(p_order_id uuid) returns void`
  - `advance_order(p_order_id uuid, p_lat float8, p_lng float8, p_photo_path text) returns order_status`
  - `confirm_order(p_order_id uuid) returns void`, `cancel_order(p_order_id uuid) returns void`
  - `process_timeouts() returns int`

Perpindahan yang sah:

| Dari | Ke | Oleh |
| --- | --- | --- |
| awaiting_provider | awaiting_payment | penyedia menerima |
| awaiting_provider | awaiting_provider | client memilih penyedia lain setelah ditolak atau 10 menit |
| awaiting_payment | scheduled | pembayaran |
| scheduled → on_the_way → arrived → awaiting_confirmation | berurutan | penyedia, langkah terakhir wajib foto |
| awaiting_confirmation | completed | client, atau otomatis 48 jam |
| awaiting_provider, awaiting_payment, scheduled, on_the_way | cancelled | client |
| awaiting_payment, scheduled, on_the_way | cancelled | penyedia |
| awaiting_payment | expired | otomatis 60 menit |

- [ ] **Step 1: Tulis tes yang gagal**

| Tes | Hasil |
| --- | --- |
| `harga 150000 menghasilkan komisi 15000 dan bersih 135000` | nilai tepat |
| `id sama dikirim dua kali tetap satu pesanan` | hasil `id` sama, `count = 1` |
| `id milik orang lain ditolak` | `throws_ok(..., 'forbidden')` |
| `harga berubah ditolak` | `throws_ok(..., 'price_changed')` |
| `penyedia tidak siap ditolak` | `throws_ok(..., 'provider_unavailable')` |
| `memesan jasa sendiri ditolak` | `throws_ok(..., 'own_service')` |
| `ubah harga setelah pesan tidak mengubah pesanan` | `orders.price` tetap |
| `penyedia tidak melihat alamat sebelum dibayar` | `is_empty` pada `order_addresses` |
| `penyedia melihat alamat saat scheduled` | satu baris |
| `alamat tertutup lagi setelah completed` | `is_empty` |
| `orang ketiga tidak melihat pesanan` | `is_empty` |
| `update langsung ke orders ditolak` | `throws_ok` kode `42501` |
| `selesai tanpa foto ditolak` | `throws_ok(..., 'photo_required')` |
| `melompati status ditolak` | `throws_ok(..., 'invalid_transition')` |
| `menerima setelah dibatalkan ditolak` | `throws_ok(..., 'invalid_transition')` |
| `simulasi ditolak saat payment_mode live` | `throws_ok(..., 'payment_not_test')` |
| `timeout 60 menit dan 48 jam` | `expired` dan `completed` |

- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Tulis migrasi.** Setiap fungsi mengunci baris dengan `select ... for update` sebelum memeriksa status, lalu menulis `order_events`. Harga selalu dibaca dari database; `p_price_seen` hanya pembanding. `process_timeouts` dijadwalkan `pg_cron` tiap menit.
- [ ] **Step 4: Tes dua koneksi bersamaan.** Buat `supabase/tests/race_accept_cancel.sh`: 20 kali menjalankan `respond_order` dan `cancel_order` bersamaan lewat dua proses `psql`. Expected: status akhir selalu `cancelled`, atau penyedia menerima lebih dulu dan pembatalan menyusul secara sah; `order_events` tidak pernah memuat dua perpindahan dari status yang sama.
- [ ] **Step 5: Jalankan semua.** Expected: PASS.
- [ ] **Step 6: Commit** `git commit -am "add order lifecycle"`

---

### Task 5: Chat, cek foto, dan penawaran

**Files:**
- Create: `supabase/migrations/20261224000105_threads.sql`
- Test: `supabase/tests/05_threads.test.sql`

**Interfaces:**
- Consumes: `orders`, `symptoms`, `search_providers`
- Produces:
  - `inquiries(id, client_id, category_id, symptom_id, district, point, photo_paths text[], status: 'open'|'ordered'|'closed')`
  - `threads(id, kind: 'order'|'check'|'help', client_id, provider_id, inquiry_id, order_id)`
  - `messages(id, thread_id, sender_id, body, photo_path, created_at)`; `id` dibuat di app
  - `offers(id, thread_id, kind: 'check'|'extra', amount, note, status: 'sent'|'accepted'|'declined'|'needs_visit')`
  - `create_inquiry(p_id uuid, p_symptom_id uuid, p_lat float8, p_lng float8, p_district text, p_photo_paths text[], p_provider_ids uuid[]) returns uuid`
  - `send_offer(p_thread_id uuid, p_kind text, p_amount int, p_note text) returns uuid`, `mark_needs_visit(p_thread_id uuid) returns void`
  - `accept_offer(p_offer_id uuid, p_order_id uuid, p_address text, p_scheduled_at timestamptz) returns uuid`, `decline_offer(p_offer_id uuid) returns void`
  - `open_help_thread() returns uuid`
  - topik realtime `thread:<id>` dan `user:<id>`

- [ ] **Step 1: Tulis tes yang gagal**

| Tes | Hasil |
| --- | --- |
| `lebih dari 3 penyedia ditolak` | `throws_ok(..., 'too_many_providers')` |
| `kurang dari 2 foto ditolak` | `throws_ok(..., 'photos_required')` |
| `gejala berbahaya ditolak` | `throws_ok(..., 'danger_symptom')` |
| `penyedia tidak melihat penawaran pesaing` | `is_empty` |
| `menerima satu harga menutup yang lain` | satu `accepted`, sisanya `declined`, inquiry `ordered` |
| `pesanan dari penawaran memakai harga penawaran` | `orders.price = offers.amount`, status `awaiting_payment` |
| `biaya tambahan hanya saat arrived` | selain itu `throws_ok(..., 'invalid_transition')` |
| `biaya tambahan yang diterima menambah harga dan komisi` | 150000 + 50000 menghasilkan 200000 dan komisi 20000 |
| `pesan dengan id sama tidak menjadi dua` | `count = 1` |
| `orang luar tidak bisa membaca atau mengirim` | `is_empty` dan kode `42501` |
| `orang luar tidak bisa berlangganan topik` | kebijakan `realtime.messages` menolak |

- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Tulis migrasi.** `messages` boleh di-`insert` langsung oleh anggota thread dengan `sender_id = auth.uid()`. Trigger setelah insert memanggil `realtime.broadcast_changes('thread:' || new.thread_id, ...)`. Kebijakan `select` pada `realtime.messages` mencocokkan `realtime.topic()` dengan keanggotaan. Menerima pesanan biasa di `respond_order` membuat thread `order`. Foto berada di bucket privat `attachments`, dengan akses mengikuti keanggotaan thread.
- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add chat, photo check and offers"`

Dokumentasi Supabase menyebut broadcast dari database gagal bila belum ada client yang tersambung pada hari itu. Uji realtime harus menyambungkan satu client lebih dulu.

---

### Task 6: Ulasan dan bantuan masalah

**Files:**
- Create: `supabase/migrations/20261224000106_trust.sql`
- Test: `supabase/tests/06_trust.test.sql`

**Interfaces:**
- Produces: `reviews(order_id, author_id, target_id, stars, body)`, `disputes(id, order_id, opened_by, reason, resolution, resolved_by, resolved_at)`; `submit_review(p_order_id uuid, p_stars int, p_body text) returns void`; `report_problem(p_order_id uuid, p_reason text) returns uuid`; `resolve_dispute(p_dispute_id uuid, p_outcome text, p_note text) returns void`, dengan `p_outcome` `complete` atau `cancel`.

- [ ] **Step 1: Tulis tes yang gagal:** ulasan sebelum `completed` ditolak `invalid_transition`; ulasan kedua oleh pihak sama ditolak `already_reviewed`; bintang di luar 1–5 ditolak `invalid_stars`; bintang 5 dan 4 menghasilkan `rating_avg = 4.5`; `report_problem` dari `arrived` atau `awaiting_confirmation` menghasilkan `disputed`; `process_timeouts` tidak menyelesaikan pesanan `disputed`; `resolve_dispute` oleh bukan admin ditolak `forbidden`.
- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Tulis migrasi.** `rating_avg` dihitung ulang dari `reviews` dalam transaksi yang sama.
- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add reviews and disputes"`

---

### Task 7: Notifikasi dan kode masuk WhatsApp

**Files:**
- Create: `supabase/migrations/20261224000107_notifications.sql`, `supabase/functions/push/index.ts`, `supabase/functions/push/message.ts`, `supabase/functions/send-otp/index.ts`, `supabase/functions/send-otp/channel.ts`
- Test: `supabase/tests/07_notifications.test.sql`, `supabase/functions/push/message.test.ts`, `supabase/functions/send-otp/send-otp.test.ts`

**Interfaces:**
- Produces: `push_tokens(token, user_id)`, `notifications(id, user_id, kind, ref_id, created_at, sent_at)`; `buildMessage(kind: NotificationKind, refId: string): { title: string; body: string; url: string }`

| `kind` | Penerima | Judul |
| --- | --- | --- |
| `order_new` | penyedia | Ada pesanan baru |
| `order_accepted` | client | Penyedia siap, silakan bayar |
| `order_declined` | client | Penyedia sibuk, pilih yang lain |
| `order_scheduled` | penyedia | Pesanan sudah dibayar |
| `order_on_the_way` | client | Penyedia sedang menuju lokasi |
| `order_done` | client | Pekerjaan selesai, cek hasilnya |
| `confirm_reminder` | client | Jangan lupa cek hasil pekerjaan |
| `inquiry_new` | penyedia | Ada yang minta cek harga |
| `offer_new` | client | Harga sudah masuk |
| `message_new` | lawan bicara | Pesan baru |

- [ ] **Step 1: Tulis tes yang gagal:** setiap perpindahan pada tabel menghasilkan tepat satu baris `notifications` untuk penerima yang benar; pengirim pesan tidak menerima notifikasinya sendiri; `confirm_reminder` dibuat sekali, 24 jam setelah `awaiting_confirmation`; `buildMessage` tidak memuat alamat, harga, atau isi chat.
- [ ] **Step 2: Jalankan** `npx supabase test db` dan `deno test supabase/functions/push`. Expected: FAIL.
- [ ] **Step 3: Implementasi.** Database Webhook pada insert `notifications` memanggil `push` dengan rahasia di header. Fungsi menolak rahasia yang salah (401), melewati baris yang sudah punya `sent_at`, dan menghapus token bila Expo membalas `DeviceNotRegistered`.
- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Tulis tes kode masuk yang gagal**

`sendCode(phone: string, code: string, env: OtpEnv): Promise<void>` di `channel.ts`; tabel `otp_sends(phone, at)` hanya bisa diakses service role.

| Tes | Hasil |
| --- | --- |
| `tanda tangan hook salah ditolak` | 401, tidak ada pesan terkirim |
| `OTP_CHANNEL=waha memanggil /api/sendText dengan chatId 62...@c.us` | satu permintaan |
| `OTP_CHANNEL=cloud mengirim template authentication` | satu permintaan ke Graph API |
| `kiriman keempat dalam 15 menit ditolak` | 429, tidak ada pesan terkirim |
| `gateway mati atau lebih dari 4 detik` | 502, percobaan tetap tercatat |
| `log tidak memuat kode atau nomor lengkap` | nomor tampil sebagai `+62812****890` |

- [ ] **Step 6: Implementasi.** Aktifkan login telepon dan Send SMS Hook Supabase ke `send-otp`; tanda tangan diperiksa dengan `standardwebhooks` dan `SEND_SMS_HOOK_SECRET`. `OTP_CHANNEL` bernilai `waha` untuk uji tertutup dan `cloud` (WhatsApp Business Platform resmi) sebelum app dibuka untuk umum. WAHA hanya diakses lewat HTTPS dengan kunci API dan memakai nomor khusus, bukan nomor pribadi. Nomor uji memakai `auth.sms.test_otp` di `supabase/config.toml` lokal, tanpa mengirim WhatsApp.
- [ ] **Step 7: Jalankan** `deno test supabase/functions/send-otp`. Expected: PASS.
- [ ] **Step 8: Commit** `git commit -am "add push notifications and whatsapp login codes"`

---

### Task 8: Fondasi app

**Files:**
- Create: `src/lib/supabase.ts`, `src/lib/database.types.ts`, `src/lib/orderStatus.ts`, `src/lib/format.ts`, `src/lib/contact.ts`, `src/lib/phone.ts`, `src/lib/errors.ts`, `src/lib/brand.ts`, `src/ui/*`, `app/_layout.tsx`, `app/index.tsx`, `app/masuk.tsx`
- Test: `src/lib/__tests__/orderStatus.test.ts`, `format.test.ts`, `contact.test.ts`, `phone.test.ts`, `errors.test.ts`, `src/ui/__tests__/ui.test.tsx`, `app/__tests__/masuk.test.tsx`

**Interfaces:**
- Produces:
  - `userStatus(status: OrderStatus): string`
  - `providerAction(status: OrderStatus): { label: string; needsPhoto: boolean } | null`
  - `formatRupiah(n: number): string`, `formatDistance(m: number): string`, `formatTime(iso: string): string`
  - `containsContact(text: string): boolean`
  - `normalizePhone(input: string): string | null`
  - `errorText(code: string): string`
  - `<Screen title>`, `<PrimaryButton label onPress busy>`, `<Card>`, `<ListState state onRetry emptyText>`, `<HelpButton>`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
expect(userStatus('awaiting_provider')).toBe('Mencari');
expect(userStatus('awaiting_payment')).toBe('Terjadwal');
expect(userStatus('scheduled')).toBe('Terjadwal');
expect(userStatus('on_the_way')).toBe('Dikerjakan');
expect(userStatus('arrived')).toBe('Dikerjakan');
expect(userStatus('awaiting_confirmation')).toBe('Selesai');
expect(userStatus('cancelled')).toBe('Dibatalkan');
expect(userStatus('expired')).toBe('Kedaluwarsa');
expect(userStatus('disputed')).toBe('Dibantu admin');
expect(providerAction('scheduled')).toEqual({ label: 'Berangkat', needsPhoto: false });
expect(providerAction('on_the_way')).toEqual({ label: 'Saya sudah tiba', needsPhoto: false });
expect(providerAction('arrived')).toEqual({ label: 'Foto hasil dan selesai', needsPhoto: true });
expect(providerAction('completed')).toBeNull();
expect(formatRupiah(150000)).toBe('Rp150.000');
expect(formatDistance(500)).toBe('± 0,5 km');
expect(formatTime('2026-12-24T02:00:00Z')).toBe('Kam, 24 Des 09.00');
expect(containsContact('wa saya 0812-3456-7890')).toBe(true);
expect(containsContact('+62 812 3456 7890')).toBe(true);
expect(containsContact('harganya 150.000 untuk 2 unit')).toBe(false);
expect(normalizePhone('0812-3456-7890')).toBe('+6281234567890');
expect(normalizePhone('62 812 3456 7890')).toBe('+6281234567890');
expect(normalizePhone('81234567890')).toBe('+6281234567890');
expect(normalizePhone('0717')).toBeNull();
expect(errorText('price_changed')).toBe('Harga baru saja berubah. Lihat harga terbaru, lalu pesan lagi.');
expect(errorText('apa_saja')).toBe('Belum berhasil. Tekan untuk coba lagi.');
```

Tes `app/masuk.tsx`: kode WhatsApp gagal terkirim tetap menampilkan pilihan Google; membatalkan jendela Google kembali ke layar masuk tanpa pesan gagal; setelah masuk dengan cara mana pun, pengguna kembali ke pesanan yang sedang diisi; tanda "Terakhir dipakai" muncul pada cara yang benar.

Tes UI: `PrimaryButton` dengan `busy` tidak memanggil `onPress`; tingginya minimal 48; `ListState` menampilkan tombol "Coba lagi" pada keadaan gagal dan tanpa internet.

- [ ] **Step 2: Jalankan** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implementasi.** `errorText` memuat semua kode kesalahan dari Task 2–6. `app/masuk.tsx` memakai `signInWithOtp({ phone })` lalu `verifyOtp({ phone, token, type: 'sms' })`: isi nomor HP, isi kode, selesai. Kode yang lengkap langsung diperiksa tanpa tombol. "Kirim ulang" aktif setelah 60 detik, dan gagal kirim menampilkan "Coba lagi" serta Bantuan yang bisa dibuka tanpa masuk (nomor kontak admin). Di bawahnya ada "Masuk dengan Google" lewat Supabase Auth. Cara yang terakhir dipakai di HP itu diberi tanda "Terakhir dipakai". Layar Akun menyediakan "Hubungkan Google" (`linkIdentity`) dan "Tambah nomor HP" (`updateUser({ phone })` dengan kode WhatsApp), supaya kedua cara membuka akun yang sama. Client yang masuk dengan Google tidak diminta nomor HP; penyedia wajib punya nomor terverifikasi saat mendaftar. Sesi disimpan, sehingga kode hanya diminta saat pertama masuk atau ganti HP. `app/index.tsx` langsung membuka beranda client; penyedia yang sudah terdaftar kembali ke peran terakhirnya. `npx supabase gen types typescript --local > src/lib/database.types.ts`.
- [ ] **Step 4: Jalankan** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add app foundation"`

---

### Task 9: Alur client

**Files:**
- Create: `src/lib/location.ts`, `src/features/order/useCreateOrder.ts`, `app/(client)/index.tsx`, `app/(client)/pesan/[serviceId].tsx`, `app/(client)/pesanan/index.tsx`, `app/(client)/pesanan/[id].tsx`, `app/(client)/akun.tsx`
- Test: `src/features/order/__tests__/useCreateOrder.test.ts`, `app/(client)/__tests__/pesan.test.tsx`, `pesanan.test.tsx`

**Interfaces:**
- Consumes: `search_providers`, `create_order`, `reassign_order`, `confirm_order`, `cancel_order`, `report_problem`, `submit_review`, UI Task 8
- Produces: `getOrderLocation(): Promise<{ kind: 'gps'; lat: number; lng: number } | { kind: 'manual' }>`; `useCreateOrder(): { submit(input: OrderInput): Promise<string>; busy: boolean }`

- [ ] **Step 1: Tulis tes yang gagal**
  - `rekomendasi pertama sudah terpilih dan Pesan aktif`
  - `tab Termurah, Terdekat, Rating mengirim p_sort yang sesuai`
  - `tamu menekan Pesan diarahkan masuk, lalu kembali dengan pilihan utuh`
  - `izin lokasi ditolak menampilkan pilihan kecamatan dan alamat, dan pesanan tetap bisa dikirim`
  - `coba lagi setelah gagal jaringan memakai p_id yang sama`
  - `price_changed memuat ulang harga dan menampilkan harga baru`
  - `pesan lagi membuka layar dengan penyedia, alamat, dan paket terakhir terisi`
  - `awaiting_confirmation menampilkan "Sudah beres" dan "Ada masalah"`
  - `tab Rumah, Digital, dan Studio menampilkan kelompoknya; kategori belum terbuka hanya punya "Kabari saya" dan tidak bisa dipesan`
  - `layar Pesanan menggabungkan pesanan, cek harga, dan riwayat; yang butuh tindakan tampil paling atas`
  - `daftar kosong menawarkan jasa lain atau Bantuan`
- [ ] **Step 2: Jalankan** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implementasi.** `p_id` dibuat sekali saat layar pesan dibuka dan disimpan sampai berhasil. Pin digeser di `react-native-maps`. Pada mode uji, tombol bayar berlabel "Bayar (uji coba)".
- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Hitung ketukan** di emulator: pesan pertama sesudah masuk paling banyak tiga layar, pesan ulang dua ketukan.
- [ ] **Step 6: Commit** `git commit -am "add client flow"`

---

### Task 10: Alur penyedia

**Files:**
- Create: `app/(provider)/daftar.tsx`, `app/(provider)/index.tsx`, `app/(provider)/masuk-pesanan/[id].tsx`, `app/(provider)/pekerjaan/[id].tsx`, `app/(provider)/harga.tsx`, `src/ui/PriceStepper.tsx`
- Test: `app/(provider)/__tests__/provider.test.tsx`, `src/ui/__tests__/PriceStepper.test.tsx`

**Interfaces:**
- Consumes: `submit_provider`, `set_price`, `set_ready`, `respond_order`, `advance_order`, `providerAction`, `prepareImage` (dibuat di sini dalam `src/lib/image.ts`)
- Produces: `prepareImage(uri: string): Promise<string>`, hasil JPEG dengan sisi terpanjang 1600 px dan kualitas 0,7; `<PriceStepper value onChange step={5000} min={5000}>`

- [ ] **Step 1: Tulis tes yang gagal**
  - `pendaftaran hanya meminta nama, jasa, harga, KTP, dan swafoto`
  - `status pending menampilkan "Sedang diperiksa", tanpa tombol Siap begawe`
  - `status rejected menampilkan alasan dan tombol Perbaiki`
  - `pesanan masuk menampilkan pendapatan bersih, bukan harga client`
  - `kecamatan tampil, alamat tidak tampil, sebelum dibayar`
  - `layar pekerjaan hanya punya satu tombol utama sesuai providerAction`
  - `foto wajib sebelum selesai; bila dibatalkan, status tidak berubah`
  - `stepper tidak turun di bawah 5000`
  - `prepareImage menghasilkan berkas JPEG tanpa data GPS`, diuji dengan foto contoh ber-GPS pada build pengembangan
- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Implementasi.** "Buka peta" membuka aplikasi peta lewat `Linking`. Izin lokasi yang diminta hanya "saat aplikasi digunakan". Berbagi lokasi selama perjalanan dikerjakan di Task 10A.
- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add provider flow"`

---

### Task 10A: Peta dan lokasi tukang selama perjalanan

**Files:**
- Create: `supabase/migrations/20261224000108_tracking.sql`, `supabase/functions/route/index.ts`, `src/features/tracking/shareLocation.ts`, `src/features/tracking/useTracking.ts`, `src/features/tracking/eta.ts`, `src/ui/TrackMap.tsx`
- Modify: `app.json`, `app/(client)/pesanan/[id].tsx`, `app/(provider)/pekerjaan/[id].tsx`, `app/_layout.tsx`
- Test: `supabase/tests/08_tracking.test.sql`, `supabase/functions/route/route.test.ts`, `src/features/tracking/__tests__/eta.test.ts`, `useTracking.test.ts`, `shareLocation.test.ts`

**Interfaces:**
- Consumes: `orders`, `order_addresses`, `advance_order`, `realtime.messages`
- Produces:
  - `order_tracks(order_id primary key, point geography, at timestamptz, route text, route_meters int, route_seconds int, route_calls int default 0)`; hanya titik terakhir, bukan riwayat perjalanan
  - `share_location(p_order_id uuid, p_lat float8, p_lng float8, p_accuracy float8) returns boolean`; `false` berarti app harus berhenti mengirim
  - topik privat `order:<id>`, acara `location` berisi `{ lat, lng, at }`
  - Edge Function `route` dengan `{ order_id }` menghasilkan `{ polyline, meters, seconds }`
  - `startSharing(orderId: string): Promise<'on' | 'denied'>`, `stopSharing(): Promise<void>`
  - `eta(point: LatLng, route: Route): { meters: number; minutes: number; offRoute: boolean }`
  - `useTracking(orderId: string): { point: LatLng | null; ageSeconds: number; route: Route | null }`

| Aturan | Nilai |
| --- | --- |
| Mulai dan berhenti | mulai saat `on_the_way`, berhenti pada status lain apa pun |
| Pengiriman | paling cepat tiap 5 detik dan setelah berpindah 20 m |
| Titik dengan ketelitian lebih buruk dari 100 m | diabaikan |
| Titik terakhir lebih dari 60 detik | client melihat "Lokasi terakhir 2 menit lalu", bukan "Lokasi langsung" |
| Lebih dari 5 menit | perkiraan waktu disembunyikan, tombol Chat ditonjolkan |
| Rute dihitung ulang | bila menyimpang lebih dari 150 m, paling banyak 5 panggilan per pesanan |

- [ ] **Step 1: Tulis tes database yang gagal**

| Tes | Hasil |
| --- | --- |
| `tukang pesanan ini saat on_the_way tersimpan` | `true`, satu baris |
| `titik kedua mengganti titik pertama` | `count = 1` |
| `pengguna lain mengirim lokasi ditolak` | `throws_ok(..., 'forbidden')` |
| `status scheduled atau arrived mengembalikan false` | tidak ada baris |
| `tiba, batal, atau selesai menghapus baris` | `is_empty` pada `order_tracks` |
| `client pesanan membaca titik; client lain dan penyedia lain tidak` | satu baris; `is_empty` |
| `orang luar tidak bisa berlangganan order:<id>` | kebijakan `realtime.messages` menolak |
| `orang luar tidak bisa meminta rute` | 403, Google tidak dipanggil |
| `panggilan rute keenam` | rute tersimpan dikembalikan, Google tidak dipanggil |

- [ ] **Step 2: Tulis tes app yang gagal**
  - `eta di awal, tengah, dan ujung rute benar; titik 200 m di samping rute bernilai offRoute`
  - `client yang membuka layar di tengah jalan langsung melihat titik terakhir`
  - `setelah koneksi pulih, titik terakhir dibaca ulang dari order_tracks`
  - `titik yang lebih lama dari yang tampil diabaikan`
  - `60 detik tanpa kabar mengubah label menjadi waktu lokasi terakhir`
  - `Google Routes gagal: penanda tetap bergerak, garis rute dan perkiraan waktu tidak tampil`
  - `izin lokasi ditolak: Berangkat tetap bisa ditekan, client melihat "Sejuk Teknik di jalan" tanpa penanda`
  - `share_location mengembalikan false menghentikan pengiriman`
  - `keluar akun menghentikan pengiriman`
- [ ] **Step 3: Jalankan semua tes.** Expected: FAIL.
- [ ] **Step 4: Implementasi server.** `share_location` mengunci pesanan, memeriksa penyedia dan status, menyimpan titik, lalu `realtime.send(..., 'location', 'order:' || p_order_id, true)`. Trigger pada `orders` menghapus baris saat status keluar dari `on_the_way`. Kunci Routes hanya berada di Edge Function, dengan mode `TWO_WHEELER` dan cadangan `DRIVE`.
- [ ] **Step 5: Implementasi app tukang.** `TaskManager.defineTask` di `app/_layout.tsx`. Tombol Berangkat memanggil `Location.startLocationUpdatesAsync` dengan `foregroundService` ("Begawe membagikan lokasi Anda sampai tiba", `killServiceOnDestroy: true`) dan `showsBackgroundLocationIndicator: true`. Di `app.json`: `isAndroidForegroundServiceEnabled: true`, `isAndroidBackgroundLocationEnabled: false`, dan `location` pada `UIBackgroundModes`. Penjelasan singkat tampil sebelum izin pertama kali diminta. Saat app dibuka lagi dan pesanan masih `on_the_way`, berbagi lokasi dilanjutkan.
- [ ] **Step 6: Implementasi peta.** `TrackMap` memakai `react-native-maps`: penanda tukang, penanda rumah, garis rute, dan sisa rute. Penanda bergeser halus di antara dua titik. "Google Maps" membuka navigasi dengan `Linking` ke `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.
- [ ] **Step 7: Jalankan** `npm test`, `npx supabase test db`, dan `deno test supabase/functions/route`. Expected: PASS.
- [ ] **Step 8: Uji di jalan dengan dua ponsel.** Catat hasilnya di `docs/uji-lokasi.md`. Belum boleh disebut berjalan sebelum semua baris lulus di ponsel asli.

| Uji | Lulus bila |
| --- | --- |
| Perjalanan 2 km, app terbuka | penanda client tertinggal paling lama 10 detik |
| Tukang membuka Google Maps selama perjalanan | titik tetap masuk |
| Layar tukang dikunci 5 menit | titik tetap masuk; diuji di Xiaomi, Oppo atau Vivo, dan Samsung |
| Data seluler mati 2 menit, lalu hidup | client melihat umur lokasi, lalu penanda menyusul |
| App tukang ditutup paksa | client melihat lokasi terakhir; berlanjut setelah app dibuka |
| Tukang menekan "Saya sudah tiba" | notifikasi hilang dan titik terhapus |
| Pemakaian baterai 30 menit | dicatat |

- [ ] **Step 9: Commit** `git commit -am "add live provider tracking"`

---

### Task 11: Layar chat dan cek foto

**Files:**
- Create: `src/features/chat/useThread.ts`, `src/features/chat/outbox.ts`, `app/thread/[id].tsx`, `app/(client)/cek/[categoryId].tsx`, `app/(client)/cek/hasil/[inquiryId].tsx`
- Test: `src/features/chat/__tests__/outbox.test.ts`, `useThread.test.ts`, `app/(client)/__tests__/cek.test.tsx`

**Interfaces:**
- Consumes: `messages`, `create_inquiry`, `send_offer`, `mark_needs_visit`, `accept_offer`, `prepareImage`, `containsContact`
- Produces: `useThread(threadId: string): { items: ChatItem[]; send(input: { body?: string; photoUri?: string }): void; retry(id: string): void }`, dengan `ChatItem.state` `'sending' | 'sent' | 'failed'`

- [ ] **Step 1: Tulis tes yang gagal**
  - `pesan tampil sebagai sending sebelum jaringan menjawab`
  - `gagal menjadi failed, dan retry memakai id yang sama`
  - `antrean dimuat ulang dari penyimpanan setelah app dibuka lagi, berstatus failed`
  - `pesan yang sama dari broadcast dan dari insert tampil satu kali`
  - `setelah tersambung lagi, pesan yang terlewat diambil dari database`
  - `nomor telepon menampilkan peringatan dengan pilihan tetap kirim`
  - `gejala berbahaya menampilkan arahan darurat tanpa unggah foto`
  - `tiga penyedia rekomendasi sudah terpilih`
  - `hasil cek mengurutkan harga dan menandai "Perlu dicek langsung"`
- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Implementasi.** Panggil `supabase.realtime.setAuth()` sebelum berlangganan. Penyedia mendapat tiga pertanyaan siap pakai per gejala, tombol "Kirim harga" dengan `PriceStepper`, dan "Perlu dicek langsung". Teks darurat diambil dari sumber resmi (PLN dan pemadam kebakaran) dan disetujui pemilik sebelum dirilis.
- [ ] **Step 4: Jalankan.** Expected: PASS.
- [ ] **Step 5: Ukur** pengiriman antar dua ponsel di 4G Pangkalpinang, 20 pesan. Expected: median di bawah 1 detik.
- [ ] **Step 6: Commit** `git commit -am "add chat and photo check screens"`

---

### Task 12: Panel admin

**Files:**
- Create: `app/admin/_layout.tsx`, `index.tsx`, `penyedia.tsx`, `pesanan.tsx`, `masalah.tsx`, `paket.tsx`, `bantuan.tsx`
- Test: `app/admin/__tests__/admin.test.tsx`

**Interfaces:**
- Consumes: `is_admin()`, `review_provider`, `resolve_dispute`, `kyc-link`, `simulate_payment`, tabel katalog

- [ ] **Step 1: Tulis tes yang gagal:** bukan admin melihat "Halaman tidak ditemukan"; admin tanpa verifikasi dua langkah diarahkan ke pengaturannya; tolak penyedia tanpa alasan tidak bisa dikirim; KTP dimuat hanya setelah tombol "Lihat KTP" ditekan; keputusan sengketa meminta konfirmasi; paket yang sudah dipakai pesanan dinonaktifkan, bukan dihapus.
- [ ] **Step 2: Jalankan.** Expected: FAIL.
- [ ] **Step 3: Implementasi.** Verifikasi dua langkah memakai TOTP bawaan Supabase. Panel hanya dibangun untuk web.
- [ ] **Step 4: Jalankan** `npm test && npx expo export --platform web`. Expected: PASS dan ekspor berhasil.
- [ ] **Step 5: Commit** `git commit -am "add admin panel"`

---

### Task 13: Uji penuh dan uji ke orang

**Files:**
- Create: `scripts/e2e.ts`, `docs/uji-pengguna.md`, `README.md`

- [ ] **Step 1: Tulis `scripts/e2e.ts`** dengan tiga akun uji lewat API publik, tanpa service role: daftar penyedia → setujui → siap begawe → cari → pesan → terima → bayar uji → berangkat → kirim tiga titik lokasi dan terima ketiganya di akun client → tiba (titik terhapus) → biaya tambahan → selesai dengan foto → konfirmasi → ulasan. Lalu cek foto ke tiga penyedia → satu harga dipilih. Setiap langkah memeriksa status dan jumlah uang.
- [ ] **Step 2: Jalankan** `npx tsx scripts/e2e.ts` pada database bersih. Expected: `SEMUA LANGKAH LULUS`, kode keluar 0.
- [ ] **Step 3: Tulis `docs/uji-pengguna.md`:** dua tugas untuk client (pesan cuci AC; tanyakan AC bocor), dua untuk penyedia (daftar; selesaikan pesanan), kolom selesai tanpa bantuan, waktu, dan kebingungan. Lulus: 4 dari 5 client dan 4 dari 5 penyedia; memesan paling lama 2 menit; mendaftar paling lama 5 menit.
- [ ] **Step 4: Tulis `README.md`:** cara menjalankan, menguji, kunci yang dibutuhkan, dan menambah admin.
- [ ] **Step 5: Jalankan semuanya** `npm run typecheck && npm test && npx supabase test db`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -am "add end-to-end check and user test guide"`

## Yang perlu disiapkan pemilik

| Kebutuhan | Dipakai di |
| --- | --- |
| Repo GitHub kosong | Task 1 |
| Kepastian nama Begawe (merek di DJKI, domain) dan ID paket Android | Sebelum build ponsel pertama; ID paket tidak bisa diganti setelah rilis di Play Store |
| Proyek Supabase region Singapura | Uji di ponsel |
| WAHA dengan nomor WhatsApp khusus dan alamat HTTPS | Task 7, uji tertutup |
| Akun WhatsApp Business Platform, nomor bisnis, dan template kode masuk yang disetujui Meta | Sebelum app dibuka untuk umum; diurus sejak awal karena menunggu persetujuan |
| Nomor kontak admin untuk Bantuan | Task 8 |
| Google OAuth client | Task 8 di ponsel |
| Kunci Google Maps untuk app (Maps SDK) dan kunci server terpisah untuk Routes API; akun Google Cloud dengan penagihan aktif dan batas kuota harian | Task 9 dan 10A di ponsel |
| Formulir Foreground Service lokasi di Play Console beserta video saat tukang menekan Berangkat | Sebelum rilis di Play Store |
| Akun Expo dan kunci push Android | Task 7 di ponsel |
| Isi paket standar dan daftar gejala | Mengganti data sementara Task 1 |
