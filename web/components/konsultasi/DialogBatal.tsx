"use client";

import { Dialog } from "@/components/agenda/Dialog";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { useCancelBooking, type CancelBookingError } from "@/hooks/useCancelBooking";
import type { BookingResponse } from "@/lib/api/types";
import { formatTanggalSingkat, formatTimeRange } from "@/lib/date";

function pesanGalat(error: CancelBookingError): string {
  switch (error.type) {
    case "too_late":
      return "Sudah kurang dari 3 jam sebelum sesi, konsultasi ini tidak bisa dibatalkan lagi.";
    case "already_cancelled":
      return "Konsultasi ini sudah dibatalkan.";
    case "already_finalized":
      return "Konsultasi ini sudah ditandai dosen.";
    default:
      return "Pembatalan belum terkirim. Coba lagi.";
  }
}

interface DialogBatalProps {
  buka: boolean;
  konsultasi: BookingResponse;
  onTutup: () => void;
  onBerhasil: () => void;
  /** Statusnya ternyata sudah berubah di server. */
  onBasi: () => void;
}

/** Minta kepastian sebelum membatalkan. Pasang `key` baru tiap dibuka. */
export function DialogBatal({
  buka,
  konsultasi,
  onTutup,
  onBerhasil,
  onBasi,
}: DialogBatalProps) {
  const { mutate, isPending, error } = useCancelBooking();
  const { slot, lecturer } = konsultasi;

  const batalkan = () =>
    mutate(
      { bookingId: konsultasi.id },
      {
        onSuccess: onBerhasil,
        onError: (err) => {
          if (err.type !== "unknown" && err.type !== "too_late") onBasi();
        },
      }
    );

  const tutup = () => {
    if (!isPending) onTutup();
  };

  return (
    <Dialog
      buka={buka}
      onTutup={tutup}
      judul="Batalkan konsultasi ini?"
      deskripsi={`${formatTanggalSingkat(slot.start_at)}, ${formatTimeRange(slot.start_at, slot.end_at)} bersama ${lecturer?.full_name}. Jam ini akan terbuka lagi untuk mahasiswa lain.`}
      kaki={
        <>
          <Tombol varian="tenang" onClick={tutup}>
            Kembali
          </Tombol>
          <Tombol
            varian="hapus"
            sibuk={isPending}
            labelSibuk="Membatalkan"
            onClick={batalkan}
          >
            Batalkan konsultasi
          </Tombol>
        </>
      }
    >
      {error && <Spanduk varian="galat">{pesanGalat(error)}</Spanduk>}
    </Dialog>
  );
}
