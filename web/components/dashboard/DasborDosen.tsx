"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Cap } from "@/components/agenda/Cap";
import { GagalMuat } from "@/components/agenda/GagalMuat";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { JudulBagian } from "@/components/agenda/JudulBagian";
import { KepalaHalaman } from "@/components/agenda/KepalaHalaman";
import { Kerangka } from "@/components/agenda/Kerangka";
import { KerangkaBaris } from "@/components/agenda/KerangkaBaris";
import { KosongBuku } from "@/components/agenda/KosongBuku";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { BarisKonsultasi } from "@/components/konsultasi/BarisKonsultasi";
import { useGerakBaris } from "@/hooks/useGerakBaris";
import { useKonsultasiTerjadwal } from "@/hooks/useKonsultasiTerjadwal";
import { useSekarang } from "@/hooks/useSekarang";
import type { BookingResponse } from "@/lib/api/types";
import { groupDashboardBookings } from "@/lib/booking";
import {
  formatJakartaLongDate,
  formatJakartaTime,
  formatTanggalSingkat,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { BarisTindak } from "./BarisTindak";
import { DialogAbsen, DialogSelesai } from "./DialogTandai";

interface Tandai {
  jenis: "completed" | "no_show";
  konsultasi: BookingResponse;
  /** Dipakai sebagai key supaya dialog yang dibuka lagi mulai dari kosong. */
  nomor: number;
  buka: boolean;
}

/** Halaman pertama dosen: sesi hari ini, yang akan datang, dan yang lewat. */
export function DasborDosen() {
  const sekarang = useSekarang();
  const { data, isError, refetch } = useKonsultasiTerjadwal();
  const { gerak, jalankan, muatUlang } = useGerakBaris();
  const [tandai, setTandai] = useState<Tandai | null>(null);

  const kelompok = data && groupDashboardBookings(data.bookings, sekarang);
  const mendatang = kelompok && [...kelompok.upcoming.values()];
  const berikutnya = mendatang?.[0]?.[0];
  const teksBerikutnya =
    berikutnya &&
    `Sesi berikutnya ${formatTanggalSingkat(berikutnya.slot.start_at)} pukul ${formatJakartaTime(berikutnya.slot.start_at)}.`;
  // Yang baru ditandai langsung dikurangi, walau barisnya masih kelihatan.
  const sisaTindak = kelompok?.needsFollowUp.filter((k) => !gerak[k.id]).length;

  const bukaDialog = (jenis: Tandai["jenis"], konsultasi: BookingResponse) =>
    setTandai((lama) => ({
      jenis,
      konsultasi,
      nomor: (lama?.nomor ?? 0) + 1,
      buka: true,
    }));

  const tutupDialog = () =>
    setTandai((lama) => lama && { ...lama, buka: false });

  const DialogTandai =
    tandai?.jenis === "no_show" ? DialogAbsen : DialogSelesai;

  return (
    <>
      <KepalaHalaman
        kode="Dashboard dosen"
        judul={formatJakartaLongDate(sekarang)}
        ringkas={
          kelompok ? (
            <>
              {kelompok.today.length > 0
                ? `${kelompok.today.length} sesi lagi hari ini.`
                : "Tidak ada sesi lagi hari ini."}
              {kelompok.today.length === 0 &&
                teksBerikutnya &&
                ` ${teksBerikutnya}`}
              {!!sisaTindak && ` ${sisaTindak} sesi menunggu ditandai.`}
            </>
          ) : (
            <>&nbsp;</>
          )
        }
        aksi={
          <TautanTombol varian="garis" href="/ketersediaan">
            Atur ketersediaan
          </TautanTombol>
        }
      />

      {isError ? (
        <GagalMuat onCoba={() => refetch()} />
      ) : (
        <div className="d-dasbor">
          <div className="d-kolom">
            <section aria-labelledby="judul-hari-ini">
              <JudulBagian
                id="judul-hari-ini"
                judul="Hari ini"
                keterangan={
                  kelompok ? `${kelompok.today.length} sesi tersisa` : "Memuat"
                }
              />
              <HalamanBuku aria-labelledby="judul-hari-ini">
                <p className="d-sekarang">
                  <span>Sekarang {formatJakartaTime(sekarang)}</span>
                </p>
                {!kelompok ? (
                  <KerangkaHariIni />
                ) : kelompok.today.length === 0 ? (
                  <KosongBuku
                    judul="Tidak ada sesi lagi hari ini"
                    aksi={
                      <Link className="f-tautan" href="/ketersediaan">
                        Atur ketersediaan
                      </Link>
                    }
                  >
                    {teksBerikutnya ??
                      "Belum ada mahasiswa yang memesan jam konsultasi."}
                  </KosongBuku>
                ) : (
                  kelompok.today.map((k) => (
                    <div className="d-baris" key={k.id}>
                      <p className="d-jam">{formatJakartaTime(k.slot.start_at)}</p>
                      <div className="d-isi">
                        <p className="d-orang">
                          {k.student?.full_name}
                          {k.student?.identity_number && (
                            <small>, NIM {k.student.identity_number}</small>
                          )}
                        </p>
                        <p className="d-topik">{k.topic}</p>
                      </div>
                      <Cap status={k.status} />
                    </div>
                  ))
                )}
              </HalamanBuku>
            </section>

            <section aria-labelledby="judul-mendatang">
              <JudulBagian
                id="judul-mendatang"
                judul="Mendatang"
                keterangan="30 hari ke depan"
              />
              <HalamanBuku aria-labelledby="judul-mendatang">
                {!mendatang ? (
                  <KerangkaBaris />
                ) : mendatang.length === 0 ? (
                  <KosongBuku judul="Belum ada sesi mendatang" />
                ) : (
                  mendatang.map((sehari, hari) =>
                    sehari.map((k, i) => (
                      <BarisKonsultasi
                        key={k.id}
                        konsultasi={k}
                        awalTanggal={i === 0}
                        palingAtas={hari === 0}
                        peran="lecturer"
                        sekarang={sekarang}
                      />
                    ))
                  )
                )}
              </HalamanBuku>
            </section>
          </div>

          <div className="d-kolom d-samping">
            <section aria-labelledby="judul-tindak">
              <JudulBagian
                id="judul-tindak"
                judul={
                  <>
                    Perlu ditindaklanjuti
                    {!!kelompok?.needsFollowUp.length && (
                      <span
                        className="d-hitung"
                        role="img"
                        aria-label={`${sisaTindak} sesi menunggu`}
                      >
                        <span
                          key={sisaTindak}
                          className={cn(
                            "gulir",
                            sisaTindak !== kelompok.needsFollowUp.length && "turun"
                          )}
                        >
                          {sisaTindak}
                        </span>
                      </span>
                    )}
                  </>
                }
                keterangan="Sesi yang sudah lewat tapi belum ditandai."
              />
              <HalamanBuku
                className="tanpa-margin"
                aria-labelledby="judul-tindak"
              >
                {!kelompok ? (
                  <div className="d-tindak">
                    <Kerangka lebar="70%" />
                    <Kerangka lebar="50%" />
                    <Kerangka lebar="60%" tinggi={36} />
                  </div>
                ) : kelompok.needsFollowUp.length === 0 ? (
                  <p className="d-beres">
                    <Check className="ic" strokeWidth={1.75} aria-hidden="true" />
                    Semua sesi sudah ditandai.
                  </p>
                ) : (
                  kelompok.needsFollowUp.map((k) => (
                    <BarisTindak
                      key={k.id}
                      konsultasi={k}
                      gerak={gerak[k.id]}
                      onSelesai={() => bukaDialog("completed", k)}
                      onAbsen={() => bukaDialog("no_show", k)}
                    />
                  ))
                )}
              </HalamanBuku>
            </section>
          </div>
        </div>
      )}

      {tandai && (
        <DialogTandai
          key={tandai.nomor}
          buka={tandai.buka}
          konsultasi={tandai.konsultasi}
          onTutup={tutupDialog}
          onBasi={muatUlang}
          onBerhasil={() => {
            tutupDialog();
            jalankan(tandai.konsultasi.id, tandai.jenis, true);
          }}
        />
      )}
    </>
  );
}

function KerangkaHariIni() {
  return [0, 1].map((i) => (
    <div className="d-baris" key={i}>
      <div className="d-jam">
        <Kerangka lebar={44} />
      </div>
      <div className="d-isi">
        <Kerangka lebar="50%" />
      </div>
    </div>
  ));
}
