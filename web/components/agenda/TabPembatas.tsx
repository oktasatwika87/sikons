"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export type WarnaTab = "biru" | "hijau" | "merah" | "oranye" | "kertas";

const KELAS_WARNA: Record<WarnaTab, string> = {
  biru: "g-tab-biru",
  hijau: "g-tab-hijau",
  merah: "g-tab-merah",
  oranye: "g-tab-oranye",
  kertas: "g-tab-kertas",
};

export interface TabItem {
  id: string;
  label: string;
  jumlah?: number;
  warna: WarnaTab;
  ariaLabel?: string;
}

interface TabPembatasProps {
  label: string;
  /** Id panel yang isinya diganti tab ini. */
  idPanel: string;
  tab: TabItem[];
  nilai: string;
  onGanti: (id: string) => void;
  varian?: "status" | "minggu";
}

/** Id elemen tab, untuk aria-labelledby di panelnya. */
export function idTab(idPanel: string, id: string): string {
  return `${idPanel}-tab-${id}`;
}

/** Tab berbentuk pembatas buku. Panah kiri dan kanan memindah pilihan. */
export function TabPembatas({
  label,
  idPanel,
  tab,
  nilai,
  onGanti,
  varian = "status",
}: TabPembatasProps) {
  const daftar = useRef<HTMLDivElement>(null);
  const tombol = useRef(new Map<string, HTMLButtonElement>());

  // Angka di tab datang belakangan dan menggeser posisi tab di kanannya.
  const isiTab = tab.map((t) => `${t.label}${t.jumlah}`).join();

  // Di HP tabnya bisa digeser. Yang terpilih selalu dibawa ke tengah.
  useEffect(() => {
    const wadah = daftar.current;
    const aktif = tombol.current.get(nilai);
    if (!wadah || !aktif) return;
    wadah.scrollLeft =
      aktif.offsetLeft - (wadah.clientWidth - aktif.offsetWidth) / 2;
  }, [nilai, isiTab]);

  const tekan = (e: KeyboardEvent<HTMLDivElement>) => {
    const kini = tab.findIndex((t) => t.id === nilai);
    const akhir = tab.length - 1;
    let tuju: number;
    switch (e.key) {
      case "ArrowRight":
        tuju = kini >= akhir ? 0 : kini + 1;
        break;
      case "ArrowLeft":
        tuju = kini <= 0 ? akhir : kini - 1;
        break;
      case "Home":
        tuju = 0;
        break;
      case "End":
        tuju = akhir;
        break;
      default:
        return;
    }
    const item = tab[tuju];
    if (!item) return;
    e.preventDefault();
    tombol.current.get(item.id)?.focus();
    onGanti(item.id);
  };

  return (
    <div
      ref={daftar}
      className={cn("g-tab", varian === "minggu" && "j-tab")}
      role="tablist"
      aria-label={label}
      onKeyDown={tekan}
    >
      {tab.map((t) => {
        const terpilih = t.id === nilai;
        return (
          <button
            key={t.id}
            ref={(el) => {
              if (el) tombol.current.set(t.id, el);
              else tombol.current.delete(t.id);
            }}
            type="button"
            role="tab"
            id={idTab(idPanel, t.id)}
            aria-controls={idPanel}
            aria-selected={terpilih}
            aria-label={t.ariaLabel}
            tabIndex={terpilih ? 0 : -1}
            className={KELAS_WARNA[t.warna]}
            onClick={() => onGanti(t.id)}
          >
            {t.label}
            {t.jumlah !== undefined && <span>{t.jumlah}</span>}
          </button>
        );
      })}
    </div>
  );
}
