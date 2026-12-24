const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const two = (n: number) => String(n).padStart(2, '0');
export const formatRupiah = (n: number) => 'Rp' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const formatDistance = (m: number) => `± ${String(m / 1000).replace('.', ',')} km`;
// WIB tidak mengenal musim panas, jadi cukup digeser 7 jam. Intl tidak lengkap di sebagian ponsel Android.
const wib = (iso: string) => new Date(new Date(iso).getTime() + 7 * 36e5);
export const formatHour = (iso: string) => { const d = wib(iso); return `${two(d.getUTCHours())}.${two(d.getUTCMinutes())}`; };
export const formatTime = (iso: string) => { const d = wib(iso); return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${formatHour(iso)}`; };
