import { merge, restore, type Local } from '../outbox';
const server = [{ id: 'a', sender_id: 'x', body: 'halo', photo_path: null, created_at: '2026-01-01T00:00:01Z' }];
const mine = (o: Partial<Local> = {}): Local => ({ id: 'b', body: 'hai', created_at: '2026-01-01T00:00:02Z', state: 'sending', ...o });
test('pesan tampil sebagai sending sebelum jaringan menjawab', () => {
  expect(merge(server, [mine()], 'me').map((m) => [m.id, m.state])).toEqual([['a', 'sent'], ['b', 'sending']]);
});
test('pesan yang sama dari server dan antrean tampil satu kali', () => {
  expect(merge([...server, { id: 'b', sender_id: 'me', body: 'hai', photo_path: null, created_at: '2026-01-01T00:00:03Z' }], [mine()], 'me')).toHaveLength(2);
});
test('antrean yang dimuat ulang berstatus failed', () => {
  expect(restore(JSON.stringify([mine()]))[0].state).toBe('failed');
  expect(restore('rusak')).toEqual([]); expect(restore(null)).toEqual([]);
});
