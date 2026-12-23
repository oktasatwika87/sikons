import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

const TUNDA = 200;
const LAMA = 600;

/** Kemajuan 0 sampai 1 untuk angka yang menghitung naik sekali. */
export function useAngkaNaik(): number {
  const dikurangi = useReducedMotion();
  const [maju, setMaju] = useState(0);

  useEffect(() => {
    if (dikurangi) return;
    let id = 0;
    let mulai: number | undefined;
    const langkah = (kini: number) => {
      mulai ??= kini + TUNDA;
      const t = Math.min(1, Math.max(0, (kini - mulai) / LAMA));
      setMaju(1 - (1 - t) ** 3);
      if (t < 1) id = requestAnimationFrame(langkah);
    };
    id = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(id);
  }, [dikurangi]);

  return dikurangi ? 1 : maju;
}
