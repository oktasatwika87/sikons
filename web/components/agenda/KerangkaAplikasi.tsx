"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BarAtas } from "./BarAtas";
import { NavBawah } from "./NavBawah";

/** Halaman yang punya tata letak sendiri, tanpa bar atas dan nav bawah. */
const TANPA_KERANGKA = ["/login", "/register"];

/** Kerangka yang membungkus semua halaman: bar atas, isi, dan nav bawah. */
export function KerangkaAplikasi({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (TANPA_KERANGKA.includes(pathname)) return children;

  return (
    <div className="g min-h-dvh">
      <a className="lewati" href="#isi">
        Lewati ke isi
      </a>
      <BarAtas />
      <main id="isi" className="g-wadah outline-none" tabIndex={-1}>
        {children}
      </main>
      <NavBawah />
    </div>
  );
}
