"use client";

import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Stabilo } from "@/components/agenda/Stabilo";
import { useAngkaNaik } from "@/hooks/useAngkaNaik";
import type { SlotReconcileSummary } from "@/lib/api/types";

const ISI: { kunci: keyof SlotReconcileSummary; label: string }[] = [
  { kunci: "created", label: "Jam dibuat" },
  { kunci: "deleted", label: "Jam dihapus" },
  { kunci: "withdrawn", label: "Jam ditarik" },
  { kunci: "restored", label: "Jam dipulihkan" },
  { kunci: "bookings_cancelled", label: "Konsultasi dibatalkan" },
];

interface PanelRingkasanProps {
  judul: string;
  ringkasan: SlotReconcileSummary;
  onTutup: () => void;
}

/**
 * Akibat perubahan terakhir. Panelnya menetap sampai ditutup, karena dosen
 * perlu tahu kalau ada konsultasi yang ikut dibatalkan.
 */
export function PanelRingkasan({
  judul,
  ringkasan,
  onTutup,
}: PanelRingkasanProps) {
  const wadah = useRef<HTMLDivElement>(null);
  const maju = useAngkaNaik();
  const adaYangBatal = maju === 1 && ringkasan.bookings_cancelled > 0;

  // Aksinya bisa dari bawah halaman, jadi panelnya dibawa ke layar.
  useEffect(() => {
    wadah.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <div ref={wadah} className="t-panel">
      <HalamanBuku className="tanpa-margin flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <Check
            className="ic mt-0.5 text-[var(--papan)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-base/6 font-bold">{judul}</h2>
            <p className="f-kecil">
              Jam kosong untuk 30 hari ke depan sudah disesuaikan.
            </p>
          </div>
          <button
            type="button"
            className="j-tutup"
            aria-label="Tutup ringkasan"
            onClick={onTutup}
          >
            <X className="ic" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <dl className="t-ringkasan">
          {ISI.map(({ kunci, label }) => {
            const angka = Math.round(ringkasan[kunci] * maju);
            const ditandai = kunci === "bookings_cancelled" && adaYangBatal;
            return (
              <div key={kunci}>
                <dt>{label}</dt>
                <dd>
                  <span aria-hidden="true">
                    {ditandai ? <Stabilo tunda={0}>{angka}</Stabilo> : angka}
                  </span>
                  <span className="sr-only">{ringkasan[kunci]}</span>
                </dd>
              </div>
            );
          })}
        </dl>
        {adaYangBatal && (
          <Spanduk varian="awas">
            Mahasiswa terkait mungkin perlu Anda kabari langsung. Konsultasinya
            tercatat sebagai dibatalkan di halaman Konsultasi.
          </Spanduk>
        )}
      </HalamanBuku>
    </div>
  );
}
