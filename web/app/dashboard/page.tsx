import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { DasborDosen } from "@/components/dashboard/DasborDosen";

export const metadata: Metadata = { title: "Dashboard | SIKONS" };

export default function DashboardPage() {
  return (
    <RequireAuth peran={["lecturer"]}>
      <DasborDosen />
    </RequireAuth>
  );
}
