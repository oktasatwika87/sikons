import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";

/**
 * Pindah dari halaman masuk atau daftar begitu sesinya ada, baik karena baru
 * saja masuk maupun karena dari awal memang sudah masuk.
 */
export function usePindahKalauMasuk(tujuan: string) {
  const { auth } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (auth.status === "authenticated") router.replace(tujuan);
  }, [auth.status, router, tujuan]);
}
