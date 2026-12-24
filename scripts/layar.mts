// Memakai app versi web seperti orang sungguhan: client memesan, penyedia menerima, sampai beri bintang.
// Jalankan setelah e2e, karena memakai penyedia yang sudah disetujui di sana.
import { chromium, type BrowserContext, type Page } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
const TYPE: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
createServer((q, r) => { let f = join('dist', decodeURIComponent(q.url!.split('?')[0])); if (!existsSync(f) || statSync(f).isDirectory()) f = 'dist/index.html'; r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(8081);
mkdirSync('layar', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), errors: string[] = [];
let n = 0;
const shot = async (p: Page, name: string) => { await p.waitForTimeout(700); await p.screenshot({ path: `layar/${String(++n).padStart(2, '0')}-${name}.png` }); console.log('layar', name); };
const open = async (): Promise<[BrowserContext, Page]> => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: -2.13, longitude: 106.13 }, permissions: ['geolocation'], locale: 'id-ID' }); const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errors.push(e.message)); return [c, p]; };
const tap = (p: Page, t: string | RegExp) => p.getByText(t, typeof t === 'string' ? { exact: true } : {}).filter({ visible: true }).last().click();
const see = (p: Page, t: string | RegExp) => p.getByText(t).filter({ visible: true }).first().waitFor();
const login = async (p: Page, hp: string) => { await p.getByLabel('Nomor WhatsApp').fill(hp); await tap(p, 'Kirim kode ke WhatsApp'); await p.getByLabel('Kode 6 angka').fill('123456'); await p.getByLabel('Kode 6 angka').waitFor({ state: 'hidden' }); };
const [, client] = await open(), [, tukang] = await open();
try {
  await client.goto('http://localhost:8081/'); await see(client, 'Ada yang butuh'); await shot(client, 'awal');
  await tap(client, 'Cari jasa'); await see(client, 'Servis AC'); await shot(client, 'beranda');
  await client.getByLabel('Servis AC', { exact: true }).click(); await see(client, 'Sejuk Teknik'); await tap(client, 'Termurah'); await see(client, 'Sejuk Teknik'); await shot(client, 'pilih-harga');
  await tap(client, 'Pesan'); await shot(client, 'masuk'); await login(client, '08110000005');
  await see(client, 'Total akhir'); await tap(client, 'Pesan'); await see(client, 'Di mana jasanya'); await client.getByLabel('Alamat atau patokan').fill('Pagar hijau, seberang musala'); await shot(client, 'lokasi');
  await tap(client, 'Pakai lokasi ini'); await see(client, 'Total akhir'); await tap(client, 'Pesan'); await see(client, /Menunggu Sejuk Teknik/); await shot(client, 'menunggu');

  await tukang.goto('http://localhost:8081/'); await tap(tukang, 'Saya penyedia jasa'); await tap(tukang, 'Masuk untuk mendaftar'); await login(tukang, '08110000002');
  await see(tukang, 'Pesanan baru'); await shot(tukang, 'siap-begawe'); await tap(tukang, 'Pesanan baru'); await see(tukang, 'Anda terima bersih'); await shot(tukang, 'pesanan-baru'); await tap(tukang, 'Terima');
  await see(tukang, 'Menunggu client membayar');
  await see(client, /siap datang/); await shot(client, 'bayar'); await tap(client, /^Bayar Rp/); await see(client, /segera berangkat/);
  await see(tukang, 'Pagar hijau'); await shot(tukang, 'berangkat'); await tap(tukang, 'Berangkat'); // label tombol besar ada di paling bawah
  await see(tukang, 'Saya sudah tiba'); await see(client, /di jalan/); const peta = client.frameLocator('iframe[title="Peta"]').first(); await peta.locator('.leaflet-marker-icon.to').waitFor(); await peta.locator('.leaflet-marker-icon.from').waitFor(); await peta.locator('.leaflet-tile-loaded').first().waitFor(); await shot(client, 'di-jalan'); await shot(tukang, 'di-jalan-tukang');
  await tap(tukang, 'Saya sudah tiba'); await see(client, 'Sedang dikerjakan');
  await client.getByLabel('Chat penyedia').click(); await client.getByLabel('Tulis pesan').fill('Tolong hubungi 0812 3456 7890'); await client.getByLabel('Kirim', { exact: true }).click(); await see(client, 'berisi nomor atau tautan'); await shot(client, 'peringatan-nomor');
  await tap(client, 'Ubah pesan'); await client.getByLabel('Tulis pesan').fill('Tolong cek remotenya juga'); await client.getByLabel('Kirim', { exact: true }).click(); await see(client, /terkirim/);
  await tap(tukang, 'Ada pekerjaan tambahan?'); await see(tukang, 'Tolong cek remotenya juga'); await tap(tukang, 'Tambah biaya'); await tukang.getByLabel('Untuk apa?').fill('Tambah freon'); await shot(tukang, 'biaya-tambahan'); await tap(tukang, 'Kirim harga');
  await see(client, 'Tambah freon'); await shot(client, 'setujui-biaya'); await tap(client, 'Setuju'); await see(client, 'Disetujui'); await see(tukang, 'Disetujui');
  await tukang.getByLabel('Kembali').last().click(); const pick = tukang.waitForEvent('filechooser'); await tukang.getByRole('button', { name: 'Foto hasil dan selesai' }).click(); await (await pick).setFiles('assets/jasa/o_ac.jpg'); await see(tukang, 'Menunggu client memeriksa'); await shot(tukang, 'selesai-tukang');
  await client.getByLabel('Kembali').last().click(); await see(client, 'Sudah beres'); await shot(client, 'cek-hasil'); await tap(client, 'Sudah beres'); await see(client, /Bagaimana kerja/); await shot(client, 'bintang'); await tap(client, 'Kirim bintang'); await see(client, 'Pesanan selesai');
  await client.goto('http://localhost:8081/pesanan'); await see(client, 'Riwayat'); await shot(client, 'daftar-pesanan');
  await client.goto('http://localhost:8081/cek/pilih'); await tap(client, 'Tukang dan listrik'); await tap(client, 'Ada percikan atau asap'); await see(client, 'Menjauh dulu'); await shot(client, 'bahaya');
  await tukang.goto('http://localhost:8081/penyedia/harga'); await see(tukang, 'Harga Anda'); await shot(tukang, 'harga');
  await client.goto('http://localhost:8081/admin'); await see(client, 'Hubungkan Google dulu'); await shot(client, 'admin-terkunci');
  if (errors.length) throw new Error('kesalahan di halaman: ' + errors.join(' | '));
  console.log('SEMUA LAYAR LULUS'); process.exit(0);
} catch (e) { await shot(client, 'GAGAL-client'); await shot(tukang, 'GAGAL-tukang'); console.log(String(e).slice(0, 900)); console.log('halaman:', errors.slice(0, 5)); console.log('teks client:', (await client.locator('body').innerText()).slice(0, 700)); console.log('teks tukang:', (await tukang.locator('body').innerText()).slice(0, 700)); process.exit(1); }
