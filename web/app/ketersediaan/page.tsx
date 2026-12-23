import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { HalamanKetersediaan } from "@/components/availability/HalamanKetersediaan";

export const metadata: Metadata = { title: "Ketersediaan | SIKONS" };

export default function KetersediaanPage() {
  return (
    <RequireAuth peran={["lecturer"]}>
      <HalamanKetersediaan />
    </RequireAuth>
  );
}
