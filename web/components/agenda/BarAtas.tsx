"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserResponse } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/AuthContext";
import { inisial } from "@/lib/inisial";
import { MENU, halamanAktif } from "./menu";
import { TautanTombol } from "./TautanTombol";

/** Bar atas: merek, menu sesuai peran, dan tautan ke akun. */
export function BarAtas() {
  const { auth } = useAuth();
  const pathname = usePathname();
  const user = auth.status === "authenticated" ? auth.user : null;
  const menu = user ? MENU[user.role] : [];

  return (
    <header className="g-bar">
      <div className="g-bar-isi">
        <Link className="g-merek" href="/">
          <b>SIKONS</b>
          <span>Buku agenda konsultasi</span>
        </Link>
        {menu.length > 0 && (
          <nav className="g-nav" aria-label="Menu utama">
            {menu.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={halamanAktif(pathname, href)}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        {user && (
          <Link
            className="g-orang"
            href="/akun"
            aria-label={`Akun ${user.full_name}`}
          >
            <span className="g-orang-teks">
              <b>{user.full_name}</b>
              <KeteranganPeran user={user} />
            </span>
            <span className="g-inisial" aria-hidden="true">
              {inisial(user.full_name)}
            </span>
          </Link>
        )}
        {auth.status === "anonymous" && (
          <div className="ml-auto flex items-center gap-5">
            <Link className="f-tautan" href="/login">
              Masuk
            </Link>
            <TautanTombol kecil href="/register">
              Daftar
            </TautanTombol>
          </div>
        )}
      </div>
    </header>
  );
}

function KeteranganPeran({ user }: { user: UserResponse }) {
  if (user.role === "lecturer") return <span>Dosen</span>;
  if (user.role === "admin") return <span>Admin</span>;
  if (!user.identity_number) return <span>Mahasiswa</span>;
  return <span className="angka">NIM {user.identity_number}</span>;
}
