/**
 * Dua huruf awal nama untuk lingkaran akun. Gelar dibuang, baik yang di depan
 * ("Dr.") maupun yang di belakang koma (", M.T.").
 */
export function inisial(nama: string): string {
  const kata = nama
    .split(",")[0]
    .split(/\s+/)
    .filter((k) => k && !k.endsWith("."));
  const huruf = kata.slice(0, 2).map((k) => k[0]).join("");
  return (huruf || nama.trim().slice(0, 1)).toUpperCase();
}
