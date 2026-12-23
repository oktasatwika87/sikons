import { Suspense } from "react";
import type { Metadata } from "next";
import { KerangkaHalaman } from "@/components/agenda/KerangkaHalaman";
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
    <Suspense fallback={<KerangkaHalaman />}>
      <LecturerList />
    </Suspense>
  );
}
