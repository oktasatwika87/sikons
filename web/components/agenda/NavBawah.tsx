"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { MENU, halamanAktif, type ItemMenu } from "./menu";

const AKUN: ItemMenu = { href: "/akun", label: "Akun", Ikon: User };

/** Menu di bawah layar, cuma tampil di HP dan setelah masuk. */
export function NavBawah() {
  const { auth } = useAuth();
  const pathname = usePathname();
  if (auth.status !== "authenticated" || !auth.user) return null;

  const menu = [...MENU[auth.user.role], AKUN];

  return (
    <nav
      className="g-navbawah"
      aria-label="Menu utama di HP"
      style={{ gridTemplateColumns: `repeat(${menu.length}, minmax(0, 1fr))` }}
    >
      {menu.map(({ href, label, Ikon }) => (
        <Link key={href} href={href} aria-current={halamanAktif(pathname, href)}>
          <Ikon className="ic" strokeWidth={1.75} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
