"use client";

import { useId, useState, type FormEvent } from "react";
import { Isian } from "@/components/agenda/Isian";
import { Lembar } from "@/components/agenda/Lembar";
import { Segmen } from "@/components/agenda/Segmen";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { useCreateAvailabilityException } from "@/hooks/useAvailability";
import type { ExceptionWithSlots } from "@/lib/api/types";
import { createExceptionSchema } from "@/lib/availability/schemas";
import { formatJakartaLongDate } from "@/lib/date";
import { DuaJam } from "./LembarAturan";

const MAKS_ALASAN = 500;

interface LembarPengecualianProps {
  buka: boolean;
  /** YYYY-MM-DD di WIB. */
  hariIni: string;
  onTutup: () => void;
  onTersimpan: (judul: string, hasil: ExceptionWithSlots) => void;
}

/** Formulir pengecualian baru. Pasang `key` baru tiap dibuka. */
export function LembarPengecualian({
  buka,
  hariIni,
  onTutup,
  onTersimpan,
}: LembarPengecualianProps) {
  const idFormulir = useId();
  const { mutate, isPending, error } = useCreateAvailabilityException();
  const [tanggal, setTanggal] = useState(hariIni);
  const [alasan, setAlasan] = useState("");
  const [waktu, setWaktu] = useState<"seharian" | "sebagian">("seharian");
  const [jam, setJam] = useState({ start_time: "09:00", end_time: "12:00" });
  const [pernahKirim, setPernahKirim] = useState(false);

  const hasil = createExceptionSchema.safeParse({
    exception_date: tanggal,
    reason: alasan.trim(),
    is_full_day: waktu === "seharian",
    ...(waktu === "sebagian" && jam),
  });
  const salahDi = new Set(
    hasil.success ? [] : hasil.error.issues.map((i) => i.path[0])
  );
  const salahTanggal = !tanggal
    ? "Tanggal harus diisi."
    : tanggal < hariIni
      ? "Pilih hari ini atau tanggal setelahnya."
      : undefined;

  const kirim = (e: FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    setPernahKirim(true);
    if (!hasil.success || salahTanggal) return;
    mutate(hasil.data, {
      onSuccess: (balasan) =>
        onTersimpan(
          `Pengecualian ${formatJakartaLongDate(tanggal)} ditambahkan`,
          balasan
        ),
    });
  };

  const tutup = () => {
    if (!isPending) onTutup();
  };

  return (
    <Lembar
      buka={buka}
      onTutup={tutup}
      kode="Formulir ketersediaan"
      judul="Pengecualian baru"
      kaki={
        <>
          <Tombol varian="tenang" onClick={tutup}>
            Batal
          </Tombol>
          <Tombol
            type="submit"
            form={idFormulir}
            sibuk={isPending}
            labelSibuk="Menyimpan"
          >
            Simpan pengecualian
          </Tombol>
        </>
      }
    >
      <form
        id={idFormulir}
        className="f-garis f-form"
        noValidate
        onSubmit={kirim}
      >
        {error && (
          <Spanduk varian="galat">
            Pengecualian belum tersimpan. Coba lagi.
          </Spanduk>
        )}
        <Isian label="Tanggal" nomor={1} salah={salahTanggal}>
          {(atribut) => (
            <input
              {...atribut}
              className="f-input"
              type="date"
              min={hariIni}
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
            />
          )}
        </Isian>
        <Isian
          label="Alasan"
          nomor={2}
          salah={
            pernahKirim && salahDi.has("reason")
              ? "Alasan harus diisi."
              : undefined
          }
        >
          {(atribut) => (
            <input
              {...atribut}
              className="f-input"
              type="text"
              autoComplete="off"
              maxLength={MAKS_ALASAN}
              placeholder="Rapat fakultas"
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
            />
          )}
        </Isian>
        <Segmen
          label="Waktu"
          nomor={3}
          pilihan={[
            { nilai: "seharian", label: "Seharian" },
            { nilai: "sebagian", label: "Sebagian jam" },
          ]}
          nilai={waktu}
          onPilih={setWaktu}
        />
        {waktu === "sebagian" && (
          <DuaJam
            nomor={4}
            mulai={jam.start_time}
            selesai={jam.end_time}
            salah={
              salahDi.has("end_time")
                ? "Jam selesai harus setelah jam mulai."
                : undefined
            }
            onGanti={(isi) => setJam((lama) => ({ ...lama, ...isi }))}
          />
        )}
        <Spanduk varian="awas">
          Konsultasi yang sudah dipesan di waktu ini ikut dibatalkan, rinciannya
          muncul setelah disimpan.
        </Spanduk>
      </form>
    </Lembar>
  );
}
