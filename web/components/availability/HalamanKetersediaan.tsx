"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { JudulBagian } from "@/components/agenda/JudulBagian";
import { KepalaHalaman } from "@/components/agenda/KepalaHalaman";
import { Tombol } from "@/components/agenda/Tombol";
import { useSekarang } from "@/hooks/useSekarang";
import type { SlotReconcileSummary } from "@/lib/api/types";
import { jakartaDateKey } from "@/lib/date";
import { DaftarAturan } from "./DaftarAturan";
import { DaftarPengecualian } from "./DaftarPengecualian";
import { LembarAturan } from "./LembarAturan";
import { LembarPengecualian } from "./LembarPengecualian";
import { PanelRingkasan } from "./PanelRingkasan";

const RENTANG_PENGECUALIAN = 90 * 24 * 60 * 60 * 1000;

/** Dosen mengatur jam konsultasi rutin dan tanggal saat tidak tersedia. */
export function HalamanKetersediaan() {
  const sekarang = useSekarang();
  const [lembar, setLembar] = useState<{
    jenis: "aturan" | "pengecualian";
    nomor: number;
    buka: boolean;
  } | null>(null);
  const [hasil, setHasil] = useState<{
    judul: string;
    ringkasan: SlotReconcileSummary;
    idBaru?: string;
    nomor: number;
  } | null>(null);
  const [panelTutup, setPanelTutup] = useState(false);

  const hariIni = jakartaDateKey(sekarang);
  const sampai = jakartaDateKey(
    new Date(sekarang.getTime() + RENTANG_PENGECUALIAN)
  );

  const bukaLembar = (jenis: "aturan" | "pengecualian") =>
    setLembar((lama) => ({ jenis, nomor: (lama?.nomor ?? 0) + 1, buka: true }));

  const tutupLembar = () =>
    setLembar((lama) => lama && { ...lama, buka: false });

  const catat = (
    judul: string,
    ringkasan: SlotReconcileSummary,
    idBaru?: string
  ) => {
    setHasil((lama) => ({
      judul,
      ringkasan,
      idBaru,
      nomor: (lama?.nomor ?? 0) + 1,
    }));
    setPanelTutup(false);
  };

  const FormulirBaru =
    lembar?.jenis === "pengecualian" ? LembarPengecualian : LembarAturan;

  return (
    <>
      <KepalaHalaman
        judul="Ketersediaan"
        ringkas="Atur jam konsultasi rutin dan tanggal saat Anda tidak tersedia. Jam kosong dibuat otomatis untuk 30 hari ke depan."
        aksi={
          <Tombol
            className="inline-flex items-center gap-2"
            onClick={() => bukaLembar("aturan")}
          >
            <Plus className="ic" strokeWidth={1.75} aria-hidden="true" />
            Tambah aturan
          </Tombol>
        }
      />

      <div aria-live="polite">
        {hasil && !panelTutup && (
          <PanelRingkasan
            key={hasil.nomor}
            judul={hasil.judul}
            ringkasan={hasil.ringkasan}
            onTutup={() => setPanelTutup(true)}
          />
        )}
      </div>

      <div className="t-atur">
        <section aria-labelledby="judul-rutin">
          <JudulBagian
            id="judul-rutin"
            judul="Jadwal rutin"
            keterangan="Berulang setiap minggu"
          />
          <DaftarAturan
            hariIni={hariIni}
            idBaru={hasil?.idBaru}
            onBerubah={catat}
          />
        </section>
        <section aria-labelledby="judul-pengecualian">
          <JudulBagian
            id="judul-pengecualian"
            judul="Pengecualian"
            keterangan="Tanggal saat Anda tidak tersedia"
            aksi={
              <Tombol
                varian="garis"
                kecil
                aria-label="Tambah pengecualian"
                onClick={() => bukaLembar("pengecualian")}
              >
                <Plus className="ic" strokeWidth={1.75} aria-hidden="true" />
                Tambah
              </Tombol>
            }
          />
          <DaftarPengecualian
            dari={hariIni}
            sampai={sampai}
            idBaru={hasil?.idBaru}
            onBerubah={catat}
          />
        </section>
      </div>

      {lembar && (
        <FormulirBaru
          key={lembar.nomor}
          buka={lembar.buka}
          hariIni={hariIni}
          onTutup={tutupLembar}
          onTersimpan={(judul, { id, slots }) => {
            tutupLembar();
            catat(judul, slots, id);
          }}
        />
      )}
    </>
  );
}
