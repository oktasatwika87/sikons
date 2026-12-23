/**
 * Halaman tujuan setelah masuk, diambil dari ?next=. Hanya alamat di dalam
 * aplikasi yang diterima. Tanpa ini, orang bisa menyebar tautan masuk yang
 * diam-diam melempar pengguna ke situs lain.
 */
export function tujuanSetelahMasuk(next: string | string[] | undefined): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  // Browser membaca "//" dan "/\" di awal alamat sebagai nama situs lain, dan
  // membuang tab atau baris baru yang terselip di tengahnya.
  if (/^\/[/\\]/.test(next) || /[\t\n\r]/.test(next)) return "/";
  return next;
}
