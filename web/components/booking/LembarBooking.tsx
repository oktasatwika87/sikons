"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Info } from "lucide-react";
import { Cap } from "@/components/agenda/Cap";
import { Isian } from "@/components/agenda/Isian";
import { Lembar } from "@/components/agenda/Lembar";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Stabilo } from "@/components/agenda/Stabilo";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { Tombol } from "@/components/agenda/Tombol";
import {
  useCreateBooking,
  type CreateBookingError,
} from "@/hooks/useCreateBooking";
import type { BookingResponse, Slot } from "@/lib/api/types";
import {
  formatJakartaLongDate,
  formatJakartaShortDate,
  formatJakartaTime,
  formatTimeRange,
  namaHariSingkat,
} from "@/lib/date";

/** Jam yang keburu tidak bisa dipesan waktu formulirnya dikirim. */
export type SebabGagal = "dipesan" | "ditutup";

interface LembarBookingProps {
  buka: boolean;
  slot: Slot;
  lecturerId: string;
  lecturerName: string;
  /** Konsultasi terjadwal lain milik mahasiswa ini, yang terdekat dulu. */
  terjadwal: BookingResponse[];
  onTutup: () => void;
  onKeburu: (sebab: SebabGagal) => void;
}

function periksaTopik(topik: string): string | undefined {
  const panjang = topik.trim().length;
  if (panjang === 0) return "Topik belum diisi.";
  if (panjang < 3) return "Topik minimal 3 karakter.";
  if (panjang > 200) return "Topik maksimal 200 karakter.";
}

function periksaBahasan(bahasan: string): string | undefined {
  if (bahasan.trim().length > 2000) return "Maksimal 2000 karakter.";
}

/**
 * Formulir pesan konsultasi. Kunci idempotensi dibuat sekali di
 * useCreateBooking, jadi pasang `key` baru tiap kali lembarnya dibuka:
 * percobaan ulang di lembar yang sama memakai kunci yang sama, dan pesanan
 * tidak tercatat dua kali walau balasan pertamanya hilang di jalan.
 */
export function LembarBooking({
  buka,
  slot,
  lecturerId,
  lecturerName,
  terjadwal,
  onTutup,
  onKeburu,
}: LembarBookingProps) {
  const idFormulir = useId();
  const [topik, setTopik] = useState("");
  const [bahasan, setBahasan] = useState("");
  const [pernahKirim, setPernahKirim] = useState(false);
  const { mutate, isPending, isSuccess, error } = useCreateBooking(lecturerId);

  const salahTopik = pernahKirim ? periksaTopik(topik) : undefined;
  const salahBahasan = pernahKirim ? periksaBahasan(bahasan) : undefined;

  const kirim = (e: FormEvent) => {
    e.preventDefault();
    if (isPending || error?.type === "lead_time") return;
    setPernahKirim(true);
    if (periksaTopik(topik) || periksaBahasan(bahasan)) return;
    mutate(
      { slotId: slot.id, topic: topik.trim(), description: bahasan.trim() },
      {
        onError: (err) => {
          if (err.type === "already_booked") onKeburu("dipesan");
          if (err.type === "withdrawn") onKeburu("ditutup");
        },
      }
    );
  };

  // Selama pesanan dikirim lembarnya jangan hilang, nanti hasilnya tidak
  // terlihat.
  const tutup = () => {
    if (!isPending) onTutup();
  };

  return (
    <Lembar
      buka={buka}
      onTutup={tutup}
      kode="Formulir konsultasi"
      judul={isSuccess ? "Konsultasi terjadwal" : "Pesan konsultasi"}
      sobekan={
        !isSuccess && (
          <>
            <Info className="ic" strokeWidth={1.75} aria-hidden="true" />
            Pembatalan masih bisa sampai 3 jam sebelum sesi.
          </>
        )
      }
      kaki={
        isSuccess ? (
          <>
            <Tombol varian="tenang" onClick={tutup}>
              Tutup
            </Tombol>
            <TautanTombol href="/konsultasi">Lihat di Konsultasi</TautanTombol>
          </>
        ) : (
          <>
            <Tombol varian="tenang" onClick={tutup}>
              Batal
            </Tombol>
            <Tombol
              type="submit"
              form={idFormulir}
              disabled={error?.type === "lead_time"}
              sibuk={isPending}
              labelSibuk="Memesan"
            >
              Pesan konsultasi
            </Tombol>
          </>
        )
      }
    >
      <div className="j-entri">
        <div className="j-entri-tgl">
          <TanggalPendek waktu={slot.start_at} />
        </div>
        <div>
          <p className="j-entri-jam angka">
            {formatTimeRange(slot.start_at, slot.end_at)}
          </p>
          <p className="j-entri-sub">{formatJakartaLongDate(slot.start_at)}, WIB</p>
          <p className="j-entri-sub">{lecturerName}</p>
        </div>
        {isSuccess && <Cap status="confirmed" besar urut tunda={200} />}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {isSuccess ? (
          <m.div
            key="sukses"
            className="flex flex-col gap-[22px]"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.24, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <p className="j-sukses-teks">Sudah tercatat di buku agendamu.</p>
            <CuplikanAgenda slot={slot} topik={topik.trim()} terjadwal={terjadwal} />
          </m.div>
        ) : (
          <m.form
            key="formulir"
            id={idFormulir}
            className="f-garis f-form"
            noValidate
            onSubmit={kirim}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.17, ease: [0.4, 0, 1, 1] }}
          >
            <PesanGalat error={error} />
            <Isian label="Topik" nomor={1} salah={salahTopik}>
              {(atribut) => (
                <input
                  {...atribut}
                  className="f-input"
                  type="text"
                  autoComplete="off"
                  placeholder="Bimbingan bab 3 skripsi"
                  value={topik}
                  onChange={(e) => setTopik(e.target.value)}
                />
              )}
            </Isian>
            <Isian
              label={
                <>
                  Yang ingin dibahas <span className="j-opsi">(opsional)</span>
                </>
              }
              nomor={2}
              salah={salahBahasan}
            >
              {(atribut) => (
                <textarea
                  {...atribut}
                  className="j-bergaris"
                  rows={4}
                  placeholder="Misalnya revisi kerangka teori dan daftar pustaka."
                  value={bahasan}
                  onChange={(e) => setBahasan(e.target.value)}
                />
              )}
            </Isian>
          </m.form>
        )}
      </AnimatePresence>
    </Lembar>
  );
}

function PesanGalat({ error }: { error: CreateBookingError | null }) {
  switch (error?.type) {
    case undefined:
    // Dua ini diurus halaman jadwal: lembarnya langsung ditutup.
    case "already_booked":
    case "withdrawn":
      return null;
    case "lead_time":
      return (
        <Spanduk varian="awas" judul="Jam ini sudah terlalu dekat">
          Pemesanan ditutup 60 menit sebelum sesi. Tutup lembar ini dan pilih jam
          lain.
        </Spanduk>
      );
    case "limit":
      return (
        <Spanduk varian="awas" judul="Kamu sudah punya 3 konsultasi aktif">
          Batalkan salah satu di <Link href="/konsultasi">halaman Konsultasi</Link>,
          lalu pesan lagi.
        </Spanduk>
      );
    default:
      return (
        <Spanduk varian="galat">Pesanan belum terkirim. Coba lagi.</Spanduk>
      );
  }
}

function TanggalPendek({ waktu, baru }: { waktu: string; baru?: boolean }) {
  const [angka, bulan] = formatJakartaShortDate(waktu).split(" ");
  return (
    <>
      <b>{baru ? <Stabilo tunda={520}>{angka}</Stabilo> : angka}</b>
      <span>
        {namaHariSingkat(waktu)}, {bulan}
      </span>
    </>
  );
}

interface CuplikanAgendaProps {
  slot: Slot;
  topik: string;
  terjadwal: BookingResponse[];
}

/** Potongan buku agenda: pesanan yang baru masuk dan yang sudah ada. */
function CuplikanAgenda({ slot, topik, terjadwal }: CuplikanAgendaProps) {
  const lain = terjadwal.filter((b) => b.slot.id !== slot.id).slice(0, 2);
  return (
    <div className="j-mini">
      <p className="j-mini-kepala">Di buku agendamu</p>
      <BarisCuplikan waktu={slot.start_at} topik={topik} baru />
      {lain.map((b) => (
        <BarisCuplikan key={b.id} waktu={b.slot.start_at} topik={b.topic} />
      ))}
    </div>
  );
}

interface BarisCuplikanProps {
  waktu: string;
  topik: string;
  baru?: boolean;
}

function BarisCuplikan({ waktu, topik, baru }: BarisCuplikanProps) {
  return (
    <div className="j-mini-baris">
      <div className="j-mini-tgl">
        <TanggalPendek waktu={waktu} baru={baru} />
      </div>
      <div className="min-w-0">
        <p className="j-mini-jam">{formatJakartaTime(waktu)}</p>
        <p className="j-mini-topik break-words">{topik}</p>
      </div>
      <Cap status="confirmed" />
    </div>
  );
}
