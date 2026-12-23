import { cn } from "@/lib/utils";

export type VarianTombol = "utama" | "tenang" | "garis" | "batal" | "hapus";

export interface GayaTombol {
  varian?: VarianTombol;
  kecil?: boolean;
  penuh?: boolean;
}

const KELAS_VARIAN: Record<VarianTombol, string> = {
  utama: "f-btn",
  tenang: "g-tenang",
  garis: "g-garis",
  batal: "g-batal",
  hapus: "f-btn g-hapus",
};

/** Kelas tombol, dipakai bersama oleh Tombol dan TautanTombol. */
export function kelasTombol({ varian = "utama", kecil, penuh }: GayaTombol) {
  return cn(
    KELAS_VARIAN[varian],
    varian === "utama" && !penuh && "tombol-pas",
    kecil && "tombol-kecil",
    penuh && "w-full"
  );
}
