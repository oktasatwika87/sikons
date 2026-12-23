import { useEffect, useEffectEvent, type RefObject } from "react";
import { useIsPresent } from "motion/react";

const BISA_FOKUS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Perilaku papan ketik untuk Lembar dan Dialog: fokus pindah ke judul, Tab
 * berputar di dalam, Escape menutup, dan halaman di belakangnya tidak ikut
 * tergulir. Begitu mulai ditutup, fokus balik ke elemen yang membukanya.
 *
 * Harus dipakai di dalam AnimatePresence.
 */
export function useFokusTerkurung(
  wadah: RefObject<HTMLElement | null>,
  awal: RefObject<HTMLElement | null>,
  onTutup: () => void
) {
  const hadir = useIsPresent();

  const tekan = useEffectEvent((e: KeyboardEvent) => {
    const el = wadah.current;
    const aktif = document.activeElement;
    // Kalau fokus ada di dialog lain yang menumpuk di atasnya, biarkan.
    if (!el || (aktif && aktif !== document.body && !el.contains(aktif))) return;

    if (e.key === "Escape") {
      e.preventDefault();
      onTutup();
      return;
    }
    if (e.key !== "Tab") return;

    const daftar = Array.from(el.querySelectorAll<HTMLElement>(BISA_FOKUS));
    if (daftar.length === 0) {
      e.preventDefault();
      return;
    }
    const pertama = daftar[0];
    const terakhir = daftar[daftar.length - 1];
    const diTepi = !daftar.includes(aktif as HTMLElement);
    if (e.shiftKey && (aktif === pertama || diTepi)) {
      e.preventDefault();
      terakhir.focus();
    } else if (!e.shiftKey && (aktif === terakhir || aktif === document.body)) {
      e.preventDefault();
      pertama.focus();
    }
  });

  useEffect(() => {
    if (!hadir) return;
    const pembuka = document.activeElement;
    const gulirLama = document.body.style.overflow;
    const saatTekan = (e: KeyboardEvent) => tekan(e);

    document.body.style.overflow = "hidden";
    awal.current?.focus({ preventScroll: true });
    document.addEventListener("keydown", saatTekan);

    return () => {
      document.removeEventListener("keydown", saatTekan);
      document.body.style.overflow = gulirLama;
      if (pembuka instanceof HTMLElement) pembuka.focus({ preventScroll: true });
    };
  }, [hadir, awal]);
}
