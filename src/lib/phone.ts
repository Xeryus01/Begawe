export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, '').replace(/^(62|0)/, '');
  return /^8\d{8,11}$/.test(d) ? '+62' + d : null;
}
