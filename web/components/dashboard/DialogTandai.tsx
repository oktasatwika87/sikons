"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Dialog } from "@/components/agenda/Dialog";
import { Isian } from "@/components/agenda/Isian";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { useCompleteBooking, type CompleteBookingError } from "@/hooks/useCompleteBooking";
import { useNoShowBooking, type NoShowBookingError } from "@/hooks/useNoShowBooking";
import type { BookingResponse } from "@/lib/api/types";
import {
  formatJakartaTime,
  formatTanggalBulanPanjang,
  formatTanggalSingkat,
  formatTimeRange,
} from "@/lib/date";

const MAKS_CATATAN = 2000;

type GalatTandai = CompleteBookingError | NoShowBookingError;

function pesanGalat(error: GalatTandai): string {
  switch (error.type) {
    case "session_not_started":
      return "Sesi ini belum dimulai.";
    case "already_finalized":
      return "Sesi ini sudah ditandai.";
    case "not_confirmed":
      return "Sesi ini tidak berstatus terjadwal.";
    default:
      return "Belum tersimpan. Coba lagi.";
  }
}

/** Status di server sudah berbeda dari yang tampil di daftar. */
function sudahBasi(error: GalatTandai): boolean {
  return error.type !== "unknown" && error.type !== "session_not_started";
}

interface DialogTandaiProps {
  buka: boolean;
  konsultasi: BookingResponse;
  onTutup: () => void;
  onBerhasil: () => void;
  onBasi: () => void;
}

/** Tandai sesi selesai, boleh sambil menulis catatan. */
export function DialogSelesai({
  buka,
  konsultasi,
  onTutup,
  onBerhasil,
  onBasi,
}: DialogTandaiProps) {
  const [catatan, setCatatan] = useState("");
  const { mutate, isPending, error } = useCompleteBooking();
  const { slot, student, topic } = konsultasi;

  const tutup = () => {
    if (!isPending) onTutup();
  };

  const simpan = () =>
    mutate(
      { bookingId: konsultasi.id, lecturerNote: catatan.trim() || undefined },
      {
        onSuccess: onBerhasil,
        onError: (err) => {
          if (sudahBasi(err)) onBasi();
        },
      }
    );

  return (
    <Dialog
      buka={buka}
      onTutup={tutup}
      peran="dialog"
      judul="Tandai sesi selesai"
      kaki={
        <>
          <Tombol varian="tenang" onClick={tutup}>
            Kembali
          </Tombol>
          <Tombol sibuk={isPending} labelSibuk="Menyimpan" onClick={simpan}>
            Simpan dan tandai selesai
          </Tombol>
        </>
      }
    >
      <div>
        <p className="d-orang">
          {student?.full_name}
          {student?.identity_number && `, NIM ${student.identity_number}`}
        </p>
        <p className="f-kecil angka">
          {formatTanggalSingkat(slot.start_at)},{" "}
          {formatTimeRange(slot.start_at, slot.end_at)}, {topic}
        </p>
      </div>
      {error && <Spanduk varian="galat">{pesanGalat(error)}</Spanduk>}
      <div className="f-garis">
        <Isian
          label={
            <>
              Catatan konsultasi <span className="j-opsi">(opsional)</span>
            </>
          }
          bantuan={`${catatan.length} dari ${MAKS_CATATAN} karakter`}
        >
          {(atribut) => (
            <textarea
              {...atribut}
              className="j-bergaris"
              rows={5}
              maxLength={MAKS_CATATAN}
              placeholder="Misalnya bagian yang perlu diperbaiki sebelum pertemuan berikutnya."
              value={catatan}
              readOnly={isPending}
              onChange={(e) => setCatatan(e.target.value)}
            />
          )}
        </Isian>
      </div>
      <Spanduk varian="info" ikon={Lock}>
        Catatan hanya terlihat oleh Anda dan tidak bisa diubah setelah disimpan.
      </Spanduk>
    </Dialog>
  );
}

/** Minta kepastian sebelum menandai mahasiswa tidak hadir. */
export function DialogAbsen({
  buka,
  konsultasi,
  onTutup,
  onBerhasil,
  onBasi,
}: DialogTandaiProps) {
  const { mutate, isPending, error } = useNoShowBooking();
  const { slot, student } = konsultasi;

  const tutup = () => {
    if (!isPending) onTutup();
  };

  const simpan = () =>
    mutate(
      { bookingId: konsultasi.id },
      {
        onSuccess: onBerhasil,
        onError: (err) => {
          if (sudahBasi(err)) onBasi();
        },
      }
    );

  return (
    <Dialog
      buka={buka}
      onTutup={tutup}
      judul="Tandai tidak hadir?"
      deskripsi={`${student?.full_name} tidak datang ke sesi ${formatTanggalBulanPanjang(slot.start_at)} pukul ${formatJakartaTime(slot.start_at)}. Status ini tidak bisa diubah lagi.`}
      kaki={
        <>
          <Tombol varian="tenang" onClick={tutup}>
            Kembali
          </Tombol>
          <Tombol sibuk={isPending} labelSibuk="Menyimpan" onClick={simpan}>
            Tandai tidak hadir
          </Tombol>
        </>
      }
    >
      {error && <Spanduk varian="galat">{pesanGalat(error)}</Spanduk>}
    </Dialog>
  );
}
