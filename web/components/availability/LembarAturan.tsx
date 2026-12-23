"use client";

import { useId, useState, type FormEvent } from "react";
import { Isian } from "@/components/agenda/Isian";
import { Lembar } from "@/components/agenda/Lembar";
import { Pilihan } from "@/components/agenda/Pilihan";
import { Segmen } from "@/components/agenda/Segmen";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { useCreateAvailabilityRule } from "@/hooks/useAvailability";
import type { RuleWithSlots } from "@/lib/api/types";
import {
  NAMA_HARI,
  PILIHAN_JAM,
  sebutAturan,
  URUTAN_HARI,
} from "@/lib/availability/aturan";
import {
  calcSlotCount,
  createRuleSchema,
  type CreateRuleValues,
} from "@/lib/availability/schemas";

const DURASI = [15, 20, 30, 45, 60, 90];

interface LembarProps<T> {
  buka: boolean;
  /** YYYY-MM-DD di WIB. */
  hariIni: string;
  onTutup: () => void;
  onTersimpan: (judul: string, hasil: T) => void;
}

/** Formulir aturan baru. Pasang `key` baru tiap dibuka supaya isinya kosong. */
export function LembarAturan({
  buka,
  hariIni,
  onTutup,
  onTersimpan,
}: LembarProps<RuleWithSlots>) {
  const idFormulir = useId();
  const { mutate, isPending, error } = useCreateAvailabilityRule();
  const [isi, setIsi] = useState<CreateRuleValues>({
    day_of_week: 1,
    start_time: "09:00",
    end_time: "12:00",
    slot_duration_min: 30,
    effective_from: hariIni,
  });

  const ganti = (sebagian: Partial<CreateRuleValues>) =>
    setIsi((lama) => ({ ...lama, ...sebagian }));

  const hasil = createRuleSchema.safeParse(isi);
  const salahDi = new Set(
    hasil.success ? [] : hasil.error.issues.map((i) => i.path[0])
  );
  const salahJam =
    salahDi.has("end_time") || salahDi.has("slot_duration_min")
      ? "Jam selesai harus setelah jam mulai, cukup untuk minimal satu sesi."
      : undefined;
  const salahMulai = !isi.effective_from
    ? "Tanggal mulai harus diisi."
    : isi.effective_from < hariIni
      ? "Tanggal mulai paling awal hari ini."
      : undefined;
  const salahSampai =
    !salahMulai && salahDi.has("effective_to")
      ? "Tanggal akhir tidak boleh sebelum tanggal mulai."
      : undefined;
  const bisaSimpan = hasil.success && !salahMulai;

  const kirim = (e: FormEvent) => {
    e.preventDefault();
    if (isPending || !bisaSimpan) return;
    mutate(hasil.data, {
      onSuccess: (balasan) =>
        onTersimpan(`Aturan ${sebutAturan(isi)} disimpan`, balasan),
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
      judul="Aturan baru"
      kaki={
        <>
          <Tombol varian="tenang" onClick={tutup}>
            Batal
          </Tombol>
          <Tombol
            type="submit"
            form={idFormulir}
            disabled={!bisaSimpan}
            sibuk={isPending}
            labelSibuk="Menyimpan"
          >
            Simpan aturan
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
        {error &&
          (error.is("ATURAN_BENTROK") ? (
            <Spanduk
              varian="galat"
              judul="Sudah ada aturan aktif di hari dan rentang jam yang sama"
            >
              Akhiri atau jeda aturan lama dulu, atau pilih hari atau jam lain.
            </Spanduk>
          ) : (
            <Spanduk varian="galat">Aturan belum tersimpan. Coba lagi.</Spanduk>
          ))}
        <Isian label="Hari" nomor={1}>
          {(atribut) => (
            <Pilihan
              {...atribut}
              value={isi.day_of_week}
              onChange={(e) => ganti({ day_of_week: Number(e.target.value) })}
            >
              {URUTAN_HARI.map((hari) => (
                <option key={hari} value={hari}>
                  {NAMA_HARI[hari]}
                </option>
              ))}
            </Pilihan>
          )}
        </Isian>
        <DuaJam
          nomor={2}
          mulai={isi.start_time}
          selesai={isi.end_time}
          salah={salahJam}
          onGanti={ganti}
        />
        <Segmen
          label="Durasi sesi"
          nomor={4}
          bantuan="Menit per sesi"
          pilihan={DURASI.map((d) => ({ nilai: d, label: String(d) }))}
          nilai={isi.slot_duration_min}
          onPilih={(slot_duration_min) => ganti({ slot_duration_min })}
        />
        <div className="t-dua">
          <Isian label="Berlaku mulai" nomor={5} salah={salahMulai}>
            {(atribut) => (
              <input
                {...atribut}
                className="f-input"
                type="date"
                min={hariIni}
                value={isi.effective_from}
                onChange={(e) => ganti({ effective_from: e.target.value })}
              />
            )}
          </Isian>
          <Isian
            label={
              <>
                Sampai <span className="j-opsi">(opsional)</span>
              </>
            }
            nomor={6}
            salah={salahSampai}
          >
            {(atribut) => (
              <input
                {...atribut}
                className="f-input"
                type="date"
                min={isi.effective_from || hariIni}
                value={isi.effective_to ?? ""}
                onChange={(e) =>
                  ganti({ effective_to: e.target.value || undefined })
                }
              />
            )}
          </Isian>
        </div>
        {bisaSimpan && (
          <Spanduk varian="info">
            {sebutAturan(isi)} dengan sesi {isi.slot_duration_min} menit:{" "}
            {calcSlotCount(hasil.data)} jam konsultasi tiap minggu.
          </Spanduk>
        )}
      </form>
    </Lembar>
  );
}

interface DuaJamProps {
  /** Nomor isian pertama, yang kedua melanjutkan. */
  nomor: number;
  mulai: string;
  selesai: string;
  salah?: string;
  onGanti: (isi: { start_time?: string; end_time?: string }) => void;
}

/** Jam mulai dan jam selesai bersebelahan. */
export function DuaJam({ nomor, mulai, selesai, salah, onGanti }: DuaJamProps) {
  const pilihan = PILIHAN_JAM.map((jam) => (
    <option key={jam} value={jam}>
      {jam}
    </option>
  ));
  return (
    <div className="t-dua">
      <Isian label="Jam mulai" nomor={nomor}>
        {(atribut) => (
          <Pilihan
            {...atribut}
            className="angka"
            value={mulai}
            onChange={(e) => onGanti({ start_time: e.target.value })}
          >
            {pilihan}
          </Pilihan>
        )}
      </Isian>
      <Isian label="Jam selesai" nomor={nomor + 1} salah={salah}>
        {(atribut) => (
          <Pilihan
            {...atribut}
            className="angka"
            value={selesai}
            onChange={(e) => onGanti({ end_time: e.target.value })}
          >
            {pilihan}
          </Pilihan>
        )}
      </Isian>
    </div>
  );
}
