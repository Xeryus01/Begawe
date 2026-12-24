// Uji penuh lewat API publik, tanpa service role: tiga akun uji di Supabase lokal (nomor uji di supabase/config.jsonc).
// Hanya langkah "jadikan admin" yang memakai psql, karena memang tidak boleh ada jalan lain.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

const URL_ = process.env.API_URL!, KEY = process.env.ANON_KEY!, DB = process.env.DB_URL!;
const AC = 'a0000000-0000-4000-8000-000000000001', VISIT = 'a0000000-0000-4000-8000-000000000011', BOCOR = 'b0000000-0000-4000-8000-000000000002', home = { p_lat: -2.13, p_lng: 106.13 };
let step = 0;
const ok = (name: string, pass: boolean, extra: unknown = '') => { step++; console.log(`${pass ? 'ok' : 'GAGAL'} ${step} ${name}`, pass ? '' : extra); if (!pass) process.exit(1); };
const eq = (name: string, a: unknown, b: unknown) => ok(name, JSON.stringify(a) === JSON.stringify(b), { dapat: a, harusnya: b });
async function login(phone: string) {
  const c = createClient(URL_, KEY, { auth: { persistSession: false } });
  const a = await c.auth.signInWithOtp({ phone }); if (a.error) throw a.error;
  const { data, error } = await c.auth.verifyOtp({ phone, token: '123456', type: 'sms' }); if (error) throw error;
  return { c, id: data.user!.id };
}
// Admin memakai akun ber-email (di produksi: Google), karena autentikator Supabase membutuhkannya.
async function emailLogin() {
  const c = createClient(URL_, KEY, { auth: { persistSession: false } }), { data, error } = await c.auth.signUp({ email: 'admin@begawe.test', password: randomUUID() });
  if (error) throw error;
  return { c, id: data.user!.id };
}
const rpc = async <T,>(c: SupabaseClient, f: string, a: object = {}) => { const { data, error } = await c.rpc(f, a); if (error) throw new Error(`${f}: ${error.message}`); return data as T; };
const fails = async (c: SupabaseClient, f: string, a: object) => (await c.rpc(f, a)).error?.message;
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', 'base64');
const up = async (c: SupabaseClient, bucket: string, path: string) => (await c.storage.from(bucket).upload(path, JPG, { contentType: 'image/jpeg' })).error?.message;
function totp(secret: string) {
  const bits = [...secret.replace(/=+$/, '')].map((x) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(x).toString(2).padStart(5, '0')).join('');
  const t = Buffer.alloc(8); t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))).update(t).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
async function listen(c: SupabaseClient, topic: string) {
  const got: { event: string; payload: Record<string, unknown> }[] = [];
  await c.realtime.setAuth();
  const state = await new Promise<string>((r) => { const ch = c.channel(topic, { config: { private: true } }).on('broadcast', { event: '*' }, (m) => got.push({ event: m.event, payload: m.payload })).subscribe((s) => { if (s !== 'CLOSED') r(s); }); setTimeout(() => { r('DIAM'); void ch; }, 10000); });
  return { state, got, until: async (f: (g: typeof got) => boolean) => { for (let i = 0; i < 50 && !f(got); i++) await new Promise((r) => setTimeout(r, 100)); return f(got); } };
}

const rina = await login('628110000001'), budi = await login('628110000002'), admin = await emailLogin(), lina = await login('628110000004');
execFileSync('psql', [DB, '-qc', `insert into public.admins values ('${admin.id}') on conflict do nothing`]);
await rina.c.from('profiles').update({ full_name: 'Rina' }).eq('id', rina.id);

// pendaftaran dan verifikasi
for (const [p, nama, harga] of [[budi, 'Sejuk Teknik', 85000], [lina, 'Dingin Jaya', 95000]] as const) {
  await p.c.from('profiles').update({ full_name: nama }).eq('id', p.id);
  eq(`${nama} mengunggah KTP`, [await up(p.c, 'kyc', `${p.id}/ktp.jpg`), await up(p.c, 'kyc', `${p.id}/muka.jpg`)], [undefined, undefined]);
  await rpc(p.c, 'submit_provider', { p_ktp_path: `${p.id}/ktp.jpg`, p_selfie_path: `${p.id}/muka.jpg`, p_lat: -2.13, p_lng: 106.139, p_prices: [{ service_id: AC, price: harga }, { service_id: VISIT, price: 40000 }] });
}
ok('KTP tidak bisa diunggah ke folder orang lain', !!(await up(rina.c, 'kyc', `${budi.id}/palsu.jpg`)));
ok('KTP tidak bisa dibaca orang lain', !!(await rina.c.storage.from('kyc').download(`${budi.id}/ktp.jpg`)).error);
eq('admin tanpa dua langkah ditolak', await fails(admin.c, 'review_provider', { p_user_id: budi.id, p_approve: true }), 'forbidden');
const f = await admin.c.auth.mfa.enroll({ factorType: 'totp', issuer: 'Begawe' }); if (f.error) throw f.error;
const v = await admin.c.auth.mfa.challengeAndVerify({ factorId: f.data.id, code: totp(f.data.totp.secret) }); if (v.error) throw v.error;
eq('admin membuka KTP lewat jalur tercatat', (await rpc<unknown[]>(admin.c, 'open_kyc', { p_user_id: budi.id })).length, 1);
for (const p of [budi, lina]) { await rpc(admin.c, 'review_provider', { p_user_id: p.id, p_approve: true }); await rpc(p.c, 'set_ready', { p_ready: true, p_lat: -2.13, p_lng: 106.139 }); }

// pesanan biasa
const tamu = createClient(URL_, KEY, { auth: { persistSession: false } });
eq('tamu mencari: termurah dulu', (await rpc<{ name: string }[]>(tamu, 'search_providers', { p_service_id: AC, ...home, p_sort: 'cheapest' })).map((x) => x.name), ['Sejuk Teknik', 'Dingin Jaya']);
const kerja = await listen(budi.c, `user:${budi.id}`); eq('penyedia tersambung', kerja.state, 'SUBSCRIBED');
eq('orang lain tidak bisa menyadap', (await listen(rina.c, `user:${budi.id}`)).state === 'SUBSCRIBED', false);
const id = randomUUID();
await rpc(rina.c, 'create_order', { p_id: id, p_service_id: AC, p_provider_id: budi.id, p_price_seen: 85000, ...home, p_district: 'Bukit Intan', p_address: 'Pagar hijau' });
ok('pesanan baru langsung sampai ke penyedia', await kerja.until((g) => g.some((x) => x.event === 'order' && x.payload.id === id)));
await rpc(budi.c, 'respond_order', { p_order_id: id, p_accept: true });
eq('alamat tertutup sebelum dibayar', (await budi.c.from('order_addresses').select('address')).data, []);
await rpc(rina.c, 'simulate_payment', { p_order_id: id });
eq('alamat terbuka setelah dibayar', (await budi.c.from('order_addresses').select('address')).data, [{ address: 'Pagar hijau' }]);

// lokasi selama perjalanan
await rpc(budi.c, 'advance_order', { p_order_id: id, p_from: 'scheduled' });
const peta = await listen(rina.c, `order:${id}`); eq('client tersambung ke peta', peta.state, 'SUBSCRIBED');
eq('orang luar tidak tersambung ke peta', (await listen(lina.c, `order:${id}`)).state === 'SUBSCRIBED', false);
for (const lng of [106.138, 106.135, 106.131]) eq(`lokasi ${lng} dikirim`, await rpc(budi.c, 'share_location', { p_order_id: id, p_lat: -2.13, p_lng: lng, p_accuracy: 8 }), true);
ok('client menerima ketiga titik', await peta.until((g) => g.filter((x) => x.event === 'location').length === 3), peta.got);
await rpc(budi.c, 'advance_order', { p_order_id: id, p_from: 'on_the_way' });
eq('titik terhapus setelah tiba', (await rina.c.from('order_tracks').select('lat')).data, []);

// chat, biaya tambahan, selesai
const t = (await rina.c.from('threads').select('id').eq('order_id', id).single()).data!.id;
const chat = await listen(rina.c, `thread:${t}`), kirim = Date.now();
eq('penyedia mengirim pesan', (await budi.c.from('messages').insert({ id: randomUUID(), thread_id: t, body: 'Freon kurang' })).error, null);
ok('pesan sampai lewat realtime', await chat.until((g) => g.some((x) => x.payload.body === 'Freon kurang'))); console.log(`   pesan sampai dalam ${Date.now() - kirim} ms`);
const extra = await rpc<string>(budi.c, 'send_offer', { p_thread_id: t, p_kind: 'extra', p_amount: 15000, p_note: 'Freon' }); await rpc(rina.c, 'accept_offer', { p_offer_id: extra });
const bukti = `${budi.id}/${id}.jpg`; eq('foto hasil terunggah', await up(budi.c, 'attachments', bukti), undefined);
ok('client belum melihat foto yang belum dilampirkan', !!(await rina.c.storage.from('attachments').createSignedUrl(bukti, 60)).error);
await rpc(budi.c, 'advance_order', { p_order_id: id, p_from: 'arrived', p_photo_path: bukti });
ok('client melihat foto hasil', !(await rina.c.storage.from('attachments').createSignedUrl(bukti, 60)).error);
await rpc(rina.c, 'confirm_order', { p_order_id: id }); await rpc(rina.c, 'submit_review', { p_order_id: id, p_stars: 5, p_body: 'Rapi' });
eq('uang akhir benar', (await rina.c.from('orders').select('status, price, commission, provider_net').eq('id', id).single()).data, { status: 'completed', price: 100000, commission: 10000, provider_net: 90000 });

// cek lewat foto
const foto = [`${rina.id}/a.jpg`, `${rina.id}/b.jpg`]; for (const p of foto) await up(rina.c, 'attachments', p);
const cek = randomUUID(); await rpc(rina.c, 'create_inquiry', { p_id: cek, p_symptom_id: BOCOR, ...home, p_district: 'Bukit Intan', p_photo_paths: foto, p_provider_ids: [budi.id, lina.id] });
const th = async (p: typeof budi) => (await p.c.from('threads').select('id').eq('inquiry_id', cek).single()).data!.id;
ok('penyedia melihat foto masalah', !(await budi.c.storage.from('attachments').createSignedUrl(foto[0], 60)).error);
const a = await rpc<string>(budi.c, 'send_offer', { p_thread_id: await th(budi), p_kind: 'check', p_amount: 120000, p_note: '' }); await rpc(lina.c, 'mark_needs_visit', { p_thread_id: await th(lina) });
eq('pesaing tidak melihat harga', (await lina.c.from('offers').select('amount')).data, [{ amount: 40000 }]);
const id2 = randomUUID(); eq('satu harga dipilih menjadi pesanan', await rpc(rina.c, 'accept_offer', { p_offer_id: a, p_order_id: id2, p_address: 'Pagar hijau' }), id2);

// masalah diputus admin
await rpc(rina.c, 'simulate_payment', { p_order_id: id2 }); for (const s of ['scheduled', 'on_the_way']) await rpc(budi.c, 'advance_order', { p_order_id: id2, p_from: s });
const d = await rpc<string>(rina.c, 'report_problem', { p_order_id: id2, p_reason: 'Masih bocor' }); await rpc(admin.c, 'resolve_dispute', { p_dispute_id: d, p_outcome: 'cancel', p_note: 'Pekerjaan tidak selesai' });
eq('keputusan admin berlaku', (await rina.c.from('orders').select('status').eq('id', id2).single()).data, { status: 'cancelled' });
console.log('SEMUA LANGKAH LULUS'); process.exit(0);
