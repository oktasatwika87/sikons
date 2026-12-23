"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { KerangkaHalaman } from "@/components/agenda/KerangkaHalaman";
import { RoleRedirect } from "@/components/auth/RoleRedirect";
import { useAuth } from "@/lib/auth/AuthContext";

/**
 * Halaman depan cuma mengarahkan: yang sudah masuk ke halaman sesuai peran,
 * tamu langsung ke halaman masuk.
 */
export default function Home() {
  const { auth } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === "anonymous") router.replace("/login");
  }, [auth.status, router]);

  if (auth.status === "authenticated") return <RoleRedirect />;
  return <KerangkaHalaman />;
}
