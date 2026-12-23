"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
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

  // Tampilkan loading singkat selagi redirect
  return (
    <div className="flex flex-1 items-center justify-center">
      <p className="text-muted-foreground">Memuat…</p>
    </div>
  );
}
