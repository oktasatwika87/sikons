/**
 * Pengganti next/navigation untuk test yang butuh URL-nya benar-benar berubah
 * waktu router dipanggil. Pakai dengan
 * vi.mock("next/navigation", () => import("@/lib/uji/navigasi")).
 */
import { useSyncExternalStore } from "react";

let alamat = new URL("http://localhost/");
let params = new URLSearchParams();
const pendengar = new Set<() => void>();

export function bukaAlamat(tujuan: string) {
  alamat = new URL(tujuan, "http://localhost");
  params = new URLSearchParams(alamat.search);
  pendengar.forEach((kabari) => kabari());
}

/** Alamat yang sedang terbuka, misal "/konsultasi?page=2". */
export function alamatSekarang(): string {
  return alamat.pathname + alamat.search;
}

const router = { push: bukaAlamat, replace: bukaAlamat, refresh: () => {} };

function dengar(kabari: () => void) {
  pendengar.add(kabari);
  return () => pendengar.delete(kabari);
}

export const useRouter = () => router;
export const usePathname = () =>
  useSyncExternalStore(dengar, () => alamat.pathname);
export const useSearchParams = () => useSyncExternalStore(dengar, () => params);
