import { Suspense } from "react";
import type { Metadata } from "next";
import { KerangkaHalaman } from "@/components/agenda/KerangkaHalaman";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { DaftarKonsultasi } from "@/components/konsultasi/DaftarKonsultasi";

export const metadata: Metadata = { title: "Konsultasi | SIKONS" };

export default function KonsultasiPage() {
  return (
    <Suspense fallback={<KerangkaHalaman />}>
      <RequireAuth peran={["student", "lecturer"]}>
        <DaftarKonsultasi />
      </RequireAuth>
    </Suspense>
  );
}
