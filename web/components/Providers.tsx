"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/lib/auth/AuthContext";
import { GerakProvider } from "@/components/agenda/GerakProvider";
import { KerangkaAplikasi } from "@/components/agenda/KerangkaAplikasi";
import { ServerBangun } from "@/components/agenda/ServerBangun";

/**
 * Wrapper client untuk seluruh halaman.
 *
 * Menyatukan empat hal yang harus ada di root tree:
 *  1. QueryClientProvider: TanStack Query untuk fetching/caching (M5c).
 *     QueryClient dibuat via useState(() => new QueryClient()): BUKAN
 *     module scope: supaya tiap render server tidak berbagi state dengan
 *     request lain. Ini jebakan klasik Next.js App Router.
 *  2. GerakProvider: pengaturan animasi Motion.
 *  3. AuthProvider: login/logon/refresh (M5b).
 *  4. KerangkaAplikasi: bar atas, isi halaman, dan nav bawah di HP.
 *
 * Nama "Providers" sengaja generik (bukan AuthLayout) karena tanggung
 * jawabnya sudah melampaui auth: lihat RINGKASAN-M5C keputusan #1.
 */
export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Retry 1x pada error jaringan: endpoint publik (M5c) tidak
            // pernah kena retry TOKEN_EXPIRED karena tidak auth-required.
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <GerakProvider>
        <AuthProvider>
          <BuangDataAkun />
          <ServerBangun />
          <KerangkaAplikasi>{children}</KerangkaAplikasi>
        </AuthProvider>
      </GerakProvider>
    </QueryClientProvider>
  );
}

/** Awalan key untuk data yang hanya boleh dilihat pemilik akunnya. */
const DATA_AKUN = ["bookings", "availability-rules", "availability-exceptions"];

/**
 * Buang data akun dari cache begitu sesinya kosong, supaya tidak terlihat oleh
 * yang masuk berikutnya di browser yang sama.
 */
function BuangDataAkun() {
  const queryClient = useQueryClient();
  const { auth } = useAuth();

  useEffect(() => {
    if (auth.status !== "anonymous") return;
    for (const kunci of DATA_AKUN) {
      queryClient.removeQueries({ queryKey: [kunci] });
    }
  }, [auth.status, queryClient]);

  return null;
}
