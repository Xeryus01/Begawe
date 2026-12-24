import { decode, eta, ageText } from '../eta';
// 0,01 derajat lintang = ± 1.112 m
const line = [{ lat: -2.10, lng: 106.10 }, { lat: -2.11, lng: 106.10 }, { lat: -2.12, lng: 106.10 }];
const route = { points: line, meters: 2224, seconds: 480 };
test('perkiraan di awal, tengah, dan ujung rute', () => {
  expect(eta(line[0], route)).toMatchObject({ minutes: 8, offRoute: false });
  expect(eta(line[1], route).minutes).toBe(4);
  expect(eta(line[1], route).meters).toBeCloseTo(1112, -2);
  expect(eta(line[2], route)).toMatchObject({ minutes: 1, meters: 0 });
});
test('200 m di samping rute dianggap menyimpang, 50 m tidak', () => {
  expect(eta({ lat: -2.11, lng: 106.1018 }, route).offRoute).toBe(true);
  expect(eta({ lat: -2.11, lng: 106.10045 }, route).offRoute).toBe(false);
});
test('polyline Google terbaca', () => {
  const p = decode('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  expect(p[0].lat).toBeCloseTo(38.5); expect(p[0].lng).toBeCloseTo(-120.2);
  expect(p[2].lat).toBeCloseTo(43.252); expect(p).toHaveLength(3);
});
test('umur lokasi jujur', () => {
  expect(ageText(20)).toBe('Lokasi langsung');
  expect(ageText(130)).toBe('Lokasi terakhir 2 menit lalu');
});
