import { Suspense } from "react";
import type { Metadata } from "next";
import { Kerangka } from "@/components/agenda/Kerangka";
import { LecturerList } from "@/components/lecturer/LecturerList";

export const metadata: Metadata = { title: "Cari dosen | SIKONS" };

/**
 * /dosen: daftar dosen dengan filter + pagination.
 *
 * Suspense membungkus LecturerList karena useSearchParams men-dynamic-kan
 * halaman ini di App Router (lihat pola /login yang sudah ada).
 */
export default function DosenPage() {
  return (
    <Suspense fallback={<Kerangka lebar={240} tinggi={40} />}>
      <LecturerList />
    </Suspense>
  );
}
