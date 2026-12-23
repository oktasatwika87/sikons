import type { ZodType } from "zod";
import type { ApiError } from "@/lib/api/errors";

/** Pesan salah pertama untuk tiap isian. Kosong kalau semuanya benar. */
export function periksaIsian<T>(
  skema: ZodType<T>,
  nilai: unknown
): Record<string, string> {
  const hasil = skema.safeParse(nilai);
  const salah: Record<string, string> = {};
  if (hasil.success) return salah;
  for (const { path, message } of hasil.error.issues) {
    salah[String(path[0])] ??= message;
  }
  return salah;
}

/** Pesan waktu percobaan dibatasi server. */
export function pesanTerlaluSering(err: ApiError): string {
  const detik = err.details?.retry_after_seconds;
  return typeof detik === "number"
    ? `Terlalu banyak percobaan. Coba lagi dalam ${detik} detik.`
    : "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
}
