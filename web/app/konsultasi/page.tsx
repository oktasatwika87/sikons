import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { DaftarKonsultasi } from "@/components/konsultasi/DaftarKonsultasi";

export const metadata: Metadata = { title: "Konsultasi | SIKONS" };

export default function KonsultasiPage() {
  return (
    <Suspense>
      <RequireAuth>
        <DaftarKonsultasi />
      </RequireAuth>
    </Suspense>
  );
}
