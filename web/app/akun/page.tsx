"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Tombol } from "@/components/agenda/Tombol";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useApiFetch } from "@/hooks/useApiFetch";
import type { UserResponse } from "@/lib/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/AuthContext";
import { formatJakartaLongDate } from "@/lib/date";

function AkunContent() {
  const apiFetch = useApiFetch();
  const [user, setUser] = useState<UserResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ user: UserResponse }>("/me")
      .then(({ user }) => setUser(user))
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat data"))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-muted-foreground text-sm">Memuat…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-destructive text-sm">{error}</p>
      </div>
    );
  }

  if (!user) return null;

  const roleLabel: Record<string, string> = {
    student: "Mahasiswa",
    lecturer: "Dosen",
    admin: "Admin",
  };

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 text-2xl/[30px] font-extrabold md:text-3xl/9">Akun Saya</h1>
      <Card>
        <CardHeader>
          <CardTitle>Data Akun</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid grid-cols-[8rem_1fr] gap-1 text-sm">
            <span className="text-muted-foreground">Nama</span>
            <span>{user.full_name}</span>

            <span className="text-muted-foreground">Email</span>
            <span>{user.email}</span>

            <span className="text-muted-foreground">Nomor identitas</span>
            <span className="tabular-nums">{user.identity_number ?? "-"}</span>

            <span className="text-muted-foreground">Peran</span>
            <span>{roleLabel[user.role] ?? user.role}</span>

            <span className="text-muted-foreground">Status</span>
            <span>{user.is_active ? "Aktif" : "Dinonaktifkan"}</span>

            <span className="text-muted-foreground">Bergabung</span>
            <span className="tabular-nums">{formatJakartaLongDate(user.created_at)}</span>
          </div>
        </CardContent>
      </Card>
      <TombolKeluar />
    </div>
  );
}

/** Pindah ke halaman masuk diurus RequireAuth begitu sesinya kosong. */
function TombolKeluar() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [sibuk, setSibuk] = useState(false);

  const keluar = async () => {
    setSibuk(true);
    try {
      await logout();
    } catch {
      // Sesi di browser tetap dihapus walau server tidak menjawab.
    }
    // Data akun ini jangan sampai terlihat oleh yang masuk berikutnya.
    queryClient.clear();
  };

  return (
    <Tombol varian="tenang" className="mt-6" sibuk={sibuk} onClick={keluar}>
      <LogOut className="ic" strokeWidth={1.75} aria-hidden="true" />
      Keluar
    </Tombol>
  );
}

export default function AkunPage() {
  return (
    <RequireAuth>
      <AkunContent />
    </RequireAuth>
  );
}
