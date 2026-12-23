import type { AvailabilityRule } from "@/lib/api/types";
import { formatWallClockTimeRange } from "@/lib/date";

/** Nama hari menurut day_of_week di backend, 0 adalah Minggu. */
export const NAMA_HARI = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

/** Urutan tampil, mulai dari Senin. */
export const URUTAN_HARI = [1, 2, 3, 4, 5, 6, 0];

/** Pilihan jam di formulir, tiap 30 menit dari 06:00 sampai 21:00. */
export const PILIHAN_JAM = Array.from({ length: 31 }, (_, i) => {
  const menit = 6 * 60 + i * 30;
  const jam = String(Math.floor(menit / 60)).padStart(2, "0");
  return `${jam}:${String(menit % 60).padStart(2, "0")}`;
});

export type KeadaanAturan =
  | "aktif"
  /** Aktif, tapi tanggal mulainya belum sampai. */
  | "belum-mulai"
  /** Hari ini hari terakhirnya, besok sudah tidak ada jam baru. */
  | "hari-terakhir"
  | "dijeda"
  | "berakhir";

/**
 * Keadaan aturan pada tanggal `hariIni` (YYYY-MM-DD di WIB). Tanggal berakhir
 * dihitung ikut berlaku, sama seperti pembuat jam di backend.
 */
export function keadaanAturan(
  aturan: AvailabilityRule,
  hariIni: string
): KeadaanAturan {
  const { effective_from: dari, effective_to: sampai } = aturan;
  if (sampai && sampai < hariIni) return "berakhir";
  if (!aturan.is_active) return "dijeda";
  if (sampai === hariIni) return "hari-terakhir";
  if (dari > hariIni) return "belum-mulai";
  return "aktif";
}

/** "Senin 09:00 - 12:00", untuk judul dialog dan label tombol. */
export function sebutAturan(
  aturan: Pick<AvailabilityRule, "day_of_week" | "start_time" | "end_time">
): string {
  return `${NAMA_HARI[aturan.day_of_week]} ${formatWallClockTimeRange(aturan.start_time, aturan.end_time)}`;
}

const daftarKata = new Intl.ListFormat("id", { type: "conjunction" });

/** "Selasa, Kamis, dan Minggu". */
export function gabungHari(hari: number[]): string {
  return daftarKata.format(hari.map((h) => NAMA_HARI[h]));
}
