"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { Spanduk } from "./Spanduk";

/** Lama menunggu sebelum dianggap servernya sedang tidur. */
const TUNGGU_MS = 4000;

/**
 * Pemberitahuan kalau server lama menjawab. Hosting gratis mematikan api yang
 * sepi, dan menyalakannya lagi bisa sampai satu menit. Tanpa ini halamannya
 * terlihat macet.
 *
 * Patokannya pemeriksaan sesi, karena itu selalu request pertama ke api.
 */
export function ServerBangun() {
  const { auth } = useAuth();
  const memuat = auth.status === "loading";
  const [lama, setLama] = useState(false);

  useEffect(() => {
    if (!memuat) return;
    const timer = setTimeout(() => setLama(true), TUNGGU_MS);
    return () => clearTimeout(timer);
  }, [memuat]);

  if (!memuat || !lama) return null;
  return (
    <Spanduk
      varian="info"
      className="fixed inset-x-4 top-2 z-40 mx-auto max-w-md"
      judul="Server demo sedang dinyalakan"
    >
      Biasanya paling lama satu menit. Halaman ini lanjut sendiri.
    </Spanduk>
  );
}
