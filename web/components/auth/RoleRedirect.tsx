"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { KerangkaHalaman } from "@/components/agenda/KerangkaHalaman";
import { useAuth } from "@/lib/auth/AuthContext";

/**
 * Redirect ke halaman sesuai role untuk user yang sudah login.
 *
 * Pola: sama dengan RequireAuth: cek auth.status di useEffect,
 * redirect pakai router.replace().
 * User anonim tidak diurus di sini, tapi di app/page.tsx.
 */
export function RoleRedirect() {
  const { auth } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status !== "authenticated" || !auth.user) return;

    switch (auth.user.role) {
      case "lecturer":
        router.replace("/dashboard");
        break;
      case "student":
        router.replace("/dosen");
        break;
      case "admin":
        router.replace("/akun");
        break;
    }
  }, [auth.status, auth.user, router]);

  return <KerangkaHalaman />;
}
