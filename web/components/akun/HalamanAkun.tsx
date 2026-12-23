"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { KepalaHalaman } from "@/components/agenda/KepalaHalaman";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { useAuth } from "@/lib/auth/AuthContext";
import { formatTanggalPanjang } from "@/lib/date";
import { inisial } from "@/lib/inisial";

const PERAN = {
  student: { nama: "Mahasiswa", nomor: "NIM" },
  lecturer: { nama: "Dosen", nomor: "NIDN" },
  admin: { nama: "Admin", nomor: null },
};

/** Data akun yang sedang masuk, dan tombol untuk keluar. */
export function HalamanAkun() {
  const { auth } = useAuth();
  const { user } = auth;
  if (!user) return null;

  const { nama, nomor } = PERAN[user.role];

  return (
    <>
      <KepalaHalaman judul="Akun" />
      <HalamanBuku className="tanpa-margin flex max-w-2xl flex-col gap-6 p-6">
        <div className="flex items-center gap-4">
          <span className="g-inisial besar" aria-hidden="true">
            {inisial(user.full_name)}
          </span>
          <div className="min-w-0">
            <h2 className="text-xl/7 font-bold">{user.full_name}</h2>
            <p className="f-kecil break-words">{user.email}</p>
          </div>
        </div>
        <dl className="a-data">
          <dt>Peran</dt>
          <dd>{nama}</dd>
          {nomor && (
            <>
              <dt>{nomor}</dt>
              <dd className="angka">{user.identity_number || "-"}</dd>
            </>
          )}
          <dt>Terdaftar sejak</dt>
          <dd className="angka">{formatTanggalPanjang(user.created_at)}</dd>
        </dl>
        {user.role === "admin" && (
          <Spanduk varian="info" judul="Belum ada halaman kelola untuk admin">
            Pengelolaan pengguna dan dosen dilakukan langsung di basis data.
          </Spanduk>
        )}
        <TombolKeluar />
      </HalamanBuku>
    </>
  );
}

/** Pindah ke halaman masuk diurus RequireAuth begitu sesinya kosong. */
function TombolKeluar() {
  const { logout } = useAuth();
  const [sibuk, setSibuk] = useState(false);

  const keluar = async () => {
    setSibuk(true);
    try {
      await logout();
    } catch {
      // Sesi di browser tetap dihapus walau server tidak menjawab.
    }
  };

  return (
    <Tombol
      varian="tenang"
      className="self-start"
      sibuk={sibuk}
      onClick={keluar}
    >
      <LogOut className="ic" strokeWidth={1.75} aria-hidden="true" />
      Keluar
    </Tombol>
  );
}
