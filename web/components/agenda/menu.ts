import {
  CalendarClock,
  House,
  NotebookText,
  Search,
  type LucideIcon,
} from "lucide-react";
import type { UserResponse } from "@/lib/api/types";

export interface ItemMenu {
  href: string;
  label: string;
  Ikon: LucideIcon;
}

const KONSULTASI: ItemMenu = {
  href: "/konsultasi",
  label: "Konsultasi",
  Ikon: NotebookText,
};

/** Menu utama tiap peran, dipakai bar atas dan nav bawah. */
export const MENU: Record<UserResponse["role"], ItemMenu[]> = {
  student: [{ href: "/dosen", label: "Cari dosen", Ikon: Search }, KONSULTASI],
  lecturer: [
    { href: "/dashboard", label: "Dashboard", Ikon: House },
    { href: "/ketersediaan", label: "Ketersediaan", Ikon: CalendarClock },
    KONSULTASI,
  ],
  admin: [],
};

/** Nilai aria-current. Halaman turunan ikut dihitung, misal /dosen/xyz. */
export function halamanAktif(
  pathname: string,
  href: string
): "page" | undefined {
  return pathname === href || pathname.startsWith(`${href}/`)
    ? "page"
    : undefined;
}
