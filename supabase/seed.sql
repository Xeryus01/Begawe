-- Data awal: kategori, paket sementara, dan gejala. Isi paket perlu disetujui pemilik sebelum uji coba.
insert into public.categories(id, name, "group", is_open, sort) values
 ('c0000000-0000-4000-8000-000000000001','Servis AC','rumah',true,1),
 ('c0000000-0000-4000-8000-000000000002','Tukang dan listrik','rumah',true,2),
 ('c0000000-0000-4000-8000-000000000003','Bersih rumah','rumah',true,3),
 ('c0000000-0000-4000-8000-000000000004','Video editor','digital',false,4),
 ('c0000000-0000-4000-8000-000000000005','Web dev','digital',false,5),
 ('c0000000-0000-4000-8000-000000000006','Desain grafis','digital',false,6),
 ('c0000000-0000-4000-8000-000000000007','Foto studio','studio',false,7),
 ('c0000000-0000-4000-8000-000000000008','Foto acara','studio',false,8),
 ('c0000000-0000-4000-8000-000000000009','Video acara','studio',false,9)
on conflict do nothing;
insert into public.services(id, category_id, name, scope, is_visit) values
 ('a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','Cuci AC split, 1 unit','Cuci unit dalam dan luar, termasuk ongkos datang.',false),
 ('a0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002','Pasang titik lampu, 1 titik','Pasang satu titik lampu, bahan tidak termasuk.',false),
 ('a0000000-0000-4000-8000-000000000003','c0000000-0000-4000-8000-000000000003','Bersih rumah, 2 jam','Satu orang, dua jam, alat dibawa penyedia.',false),
 ('a0000000-0000-4000-8000-000000000011','c0000000-0000-4000-8000-000000000001','Kunjungan cek AC','Datang memeriksa dan memberi harga.',true),
 ('a0000000-0000-4000-8000-000000000012','c0000000-0000-4000-8000-000000000002','Kunjungan cek listrik','Datang memeriksa dan memberi harga.',true),
 ('a0000000-0000-4000-8000-000000000013','c0000000-0000-4000-8000-000000000003','Kunjungan cek rumah','Datang melihat dan memberi harga.',true)
on conflict do nothing;
insert into public.symptoms(id, category_id, label, photo_hints, danger) values
 ('b0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','AC tidak dingin','{"Bagian depan AC","Stiker tipe AC"}',false),
 ('b0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001','AC bocor','{"Bagian yang bocor","Stiker tipe AC"}',false),
 ('b0000000-0000-4000-8000-000000000003','c0000000-0000-4000-8000-000000000002','Stopkontak mati','{"Stopkontaknya","Kotak MCB dari depan"}',false),
 ('b0000000-0000-4000-8000-000000000004','c0000000-0000-4000-8000-000000000002','Ada percikan atau asap','{}',true),
 ('b0000000-0000-4000-8000-000000000005','c0000000-0000-4000-8000-000000000001','Ada asap atau bau terbakar','{}',true),
 ('b0000000-0000-4000-8000-000000000006','c0000000-0000-4000-8000-000000000003','Rumah lama tidak dibersihkan','{"Ruangan utama","Bagian paling kotor"}',false)
on conflict do nothing;
-- shortcut: hanya Bukit Intan yang punya koordinat bersumber (Wikipedia); sisanya memakai titik kota.
-- Ganti dengan titik kantor kecamatan sebelum uji coba, supaya jarak tanpa GPS akurat.
insert into public.districts values
 (1,'Bukit Intan',-2.1531,106.1496),(2,'Taman Sari',-2.1,106.1),(3,'Pangkalbalam',-2.1,106.1),(4,'Rangkui',-2.1,106.1),
 (5,'Gerunggang',-2.1,106.1),(6,'Gabek',-2.1,106.1),(7,'Girimaya',-2.1,106.1)
on conflict do nothing;
