import { useEffect, useState } from "react";

const SATU_MENIT = 60_000;

/** Waktu sekarang, diperbarui tiap menit. */
export function useSekarang(): Date {
  const [sekarang, setSekarang] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setSekarang(new Date()), SATU_MENIT);
    return () => clearInterval(id);
  }, []);
  return sekarang;
}
