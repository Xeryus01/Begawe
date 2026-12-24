begin;
\ir helpers.psql
select plan(9);
select has_table('public', 'services', 'services ada');
select is((select count(*)::int from public.categories where is_open), 3, 'tiga kategori awal dibuka');
select t.person(1, 'Rina'); select t.person(2, 'Budi');
select is((select full_name from public.profiles where id = t.id(1)), 'Rina', 'profil dibuat otomatis');
set local role anon;
select isnt_empty('select 1 from public.services', 'tamu bisa melihat jasa');
select throws_ok('select 1 from public.profiles', '42501', null, 'tamu tidak melihat profil');
select is(public.is_admin(), false, 'tamu bukan admin');
select t.be(1);
select is((select count(*)::int from public.profiles), 1, 'hanya melihat profil sendiri');
select t.root(); insert into public.admins values (t.id(1)); select t.be(1);
select is(public.is_admin(), false, 'admin tanpa verifikasi dua langkah ditolak');
select t.be(1, 'aal2');
select is(public.is_admin(), true, 'admin dengan dua langkah diterima');
select * from finish();
rollback;
