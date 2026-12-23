import type { Metadata } from "next";
import { HalamanAkun } from "@/components/akun/HalamanAkun";
import { RequireAuth } from "@/components/auth/RequireAuth";

export const metadata: Metadata = { title: "Akun | SIKONS" };

export default function AkunPage() {
  return (
    <RequireAuth>
      <HalamanAkun />
    </RequireAuth>
  );
}
