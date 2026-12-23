import type { Variants } from "motion/react";

/**
 * Gerak ganti isi seperti membalik halaman, untuk AnimatePresence mode "wait".
 * `custom` berisi arahnya: 1 kalau maju, -1 kalau mundur. Isi lama keluar ke
 * satu sisi, yang baru masuk dari sisi sebaliknya.
 */
export const GERAK_BALIK: Variants = {
  masuk: (arah: number) => ({ opacity: 0, x: 24 * arah }),
  diam: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: [0.2, 0.7, 0.2, 1] },
  },
  keluar: (arah: number) => ({
    opacity: 0,
    x: -24 * arah,
    transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
  }),
};
