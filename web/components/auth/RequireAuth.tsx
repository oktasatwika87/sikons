"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { KerangkaHalaman } from "@/components/agenda/KerangkaHalaman";
import type { UserResponse } from "@/lib/api/types";
import { useAuth, type AuthState } from "@/lib/auth/AuthContext";
import { RoleRedirect } from "./RoleRedirect";

interface RequireAuthProps {
  children: ReactNode;
  /** Peran yang boleh membuka halamannya. Kosong berarti semua peran. */
  peran?: UserResponse["role"][];
}

/**
 * Alamat halaman masuk. Kalau penyebabnya tombol Keluar, tujuannya tidak
 * dibawa supaya yang masuk berikutnya tidak mendarat di halaman orang
 * sebelumnya.
 */
function alamatMasuk(auth: AuthState, sekarang: string): string {
  if (auth.keluarSendiri) return "/login";
  const params = new URLSearchParams();
  if (auth.sesiHabis) params.set("sesi", "berakhir");
  params.set("next", sekarang);
  return `/login?${params}`;
}

/**
 * Proteksi route client-side.
 *
 * - status "loading" dan "anonymous": tampilkan kerangka halaman. Yang
 *   anonymous sekalian diarahkan ke halaman masuk.
 * - status "authenticated": render children, atau arahkan ke halaman perannya
 *   sendiri kalau perannya tidak cocok.
 *
 * Tidak ada middleware Next.js: murni client-side. Yang benar-benar menjaga
 * datanya tetap backend.
 */
export function RequireAuth({ children, peran }: RequireAuthProps) {
  const { auth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status === "anonymous") {
      router.replace(alamatMasuk(auth, pathname + window.location.search));
    }
  }, [auth, pathname, router]);

  if (auth.status !== "authenticated") return <KerangkaHalaman />;
  if (peran && auth.user && !peran.includes(auth.user.role)) {
    return <RoleRedirect />;
  }
  return <>{children}</>;
}
