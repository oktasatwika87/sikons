import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "motion/react";
import type { BookingResponse } from "@/lib/api/types";

const LAMA_TANDA = 1000;
const LAMA_SUSUT = 340;

export interface GerakBaris {
  /** Status baru, sudah disimpan server tapi daftarnya belum dimuat ulang. */
  status: BookingResponse["status"];
  /** True waktu barisnya sedang menyusut sebelum hilang dari daftar. */
  susut: boolean;
}

const tunggu = (ms: number) => new Promise((selesai) => setTimeout(selesai, ms));

/**
 * Urutan gerak setelah status konsultasi berubah: tandanya (cap, coretan, atau
 * paraf) dilihat dulu, barisnya menyusut, baru daftarnya dimuat ulang. Tiap
 * baris punya urutannya sendiri, jadi baris lain tetap bisa dipakai.
 */
export function useGerakBaris() {
  const queryClient = useQueryClient();
  const dikurangi = useReducedMotion();
  const [gerak, setGerak] = useState<Record<string, GerakBaris>>({});

  const muatUlang = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bookings"] }),
      // Jam yang dibatalkan terbuka lagi di jadwal dosen.
      queryClient.invalidateQueries({ queryKey: ["lecturer"] }),
    ]);

  const jalankan = async (
    id: string,
    status: GerakBaris["status"],
    hilangDariDaftar: boolean
  ) => {
    if (!dikurangi) {
      setGerak((lama) => ({ ...lama, [id]: { status, susut: false } }));
      await tunggu(LAMA_TANDA);
      if (hilangDariDaftar) {
        setGerak((lama) => ({ ...lama, [id]: { status, susut: true } }));
        await tunggu(LAMA_SUSUT);
      }
    }
    await muatUlang();
    setGerak((lama) => {
      const sisa = { ...lama };
      delete sisa[id];
      return sisa;
    });
  };

  return { gerak, jalankan, muatUlang };
}
