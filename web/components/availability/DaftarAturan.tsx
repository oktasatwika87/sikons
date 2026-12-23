"use client";

import { useState } from "react";
import { DialogYakin } from "@/components/agenda/DialogYakin";
import { GagalMuat } from "@/components/agenda/GagalMuat";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { Kerangka } from "@/components/agenda/Kerangka";
import { KosongBuku } from "@/components/agenda/KosongBuku";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Stabilo } from "@/components/agenda/Stabilo";
import { Tombol } from "@/components/agenda/Tombol";
import {
  useAvailabilityRules,
  useDeleteAvailabilityRule,
  useUpdateAvailabilityRule,
} from "@/hooks/useAvailability";
import type { AvailabilityRule, SlotReconcileSummary } from "@/lib/api/types";
import {
  gabungHari,
  keadaanAturan,
  NAMA_HARI,
  sebutAturan,
  URUTAN_HARI,
} from "@/lib/availability/aturan";
import { calcSlotCount } from "@/lib/availability/schemas";
import {
  formatJakartaDate,
  formatJakartaShortDate,
  formatWallClockTimeRange,
} from "@/lib/date";

type Aksi = "akhiri" | "jeda" | "hapus";

const TEKS: Record<
  Aksi,
  { judul: (s: string) => string; isi: string; tombol: string; hasil: string }
> = {
  akhiri: {
    judul: (s) => `Akhiri jadwal ${s}?`,
    isi: "Jadwal ini berhenti setelah hari ini dan tetap tercatat. Konsultasi yang sudah dipesan setelah hari ini ikut dibatalkan, rinciannya muncul setelah disimpan.",
    tombol: "Akhiri jadwal",
    hasil: "diakhiri",
  },
  jeda: {
    judul: (s) => `Jeda jadwal ${s}?`,
    isi: "Jam kosong dari jadwal ini ditutup sampai Anda melanjutkannya. Konsultasi yang sudah dipesan ikut dibatalkan, rinciannya muncul setelah disimpan.",
    tombol: "Jeda jadwal",
    hasil: "dijeda",
  },
  hapus: {
    judul: (s) => `Hapus jadwal ${s} dari daftar?`,
    isi: "Jadwal ini sudah tidak aktif, jadi tidak ada konsultasi yang ikut dibatalkan.",
    tombol: "Hapus",
    hasil: "dihapus",
  },
};

interface DaftarAturanProps {
  /** YYYY-MM-DD di WIB. */
  hariIni: string;
  /** Id aturan yang baru disimpan, untuk diberi stabilo. */
  idBaru?: string;
  onBerubah: (judul: string, ringkasan: SlotReconcileSummary) => void;
}

/** Jadwal rutin dosen, dikelompokkan per hari dari Senin. */
export function DaftarAturan({ hariIni, idBaru, onBerubah }: DaftarAturanProps) {
  const { data, isError, refetch } = useAvailabilityRules();
  const ubah = useUpdateAvailabilityRule();
  const hapus = useDeleteAvailabilityRule();
  const [tanya, setTanya] = useState<{
    aksi: Aksi;
    aturan: AvailabilityRule;
    nomor: number;
    buka: boolean;
  } | null>(null);
  const [gagalLanjut, setGagalLanjut] = useState<string | null>(null);

  if (isError) return <GagalMuat onCoba={() => refetch()} />;

  const jalankan = async (aksi: Aksi, aturan: AvailabilityRule) => {
    const { slots } =
      aksi === "hapus"
        ? await hapus.mutateAsync(aturan.id)
        : await ubah.mutateAsync({
            id: aturan.id,
            body:
              aksi === "akhiri"
                ? { effective_to: hariIni }
                : { is_active: false },
          });
    onBerubah(`Aturan ${sebutAturan(aturan)} ${TEKS[aksi].hasil}`, slots);
  };

  const lanjutkan = (aturan: AvailabilityRule) => {
    setGagalLanjut(null);
    ubah.mutate(
      { id: aturan.id, body: { is_active: true } },
      {
        onSuccess: ({ slots }) =>
          onBerubah(`Aturan ${sebutAturan(aturan)} dilanjutkan`, slots),
        onError: (err) =>
          setGagalLanjut(
            err.is("ATURAN_BENTROK")
              ? "Jadwal ini bentrok dengan aturan aktif lain di hari yang sama. Akhiri atau jeda aturan lainnya dulu."
              : "Jadwal belum dilanjutkan. Coba lagi."
          ),
      }
    );
  };

  const perHari = URUTAN_HARI.map((hari) => ({
    hari,
    aturan: data?.filter((a) => a.day_of_week === hari) ?? [],
  }));
  const kosong = perHari.filter((h) => h.aturan.length === 0);

  return (
    <>
      {gagalLanjut && (
        <Spanduk
          varian="galat"
          className="mb-4"
          onTutup={() => setGagalLanjut(null)}
        >
          {gagalLanjut}
        </Spanduk>
      )}
      <HalamanBuku aria-labelledby="judul-rutin">
        {!data ? (
          [0, 1, 2].map((i) => (
            <div className="t-hari" key={i}>
              <div className="t-hari-nama">
                <Kerangka lebar={52} />
              </div>
              <Kerangka lebar="70%" tinggi={40} />
            </div>
          ))
        ) : data.length === 0 ? (
          <KosongBuku judul="Belum ada jadwal rutin">
            Tambahkan aturan supaya mahasiswa bisa memesan jam konsultasi Anda.
          </KosongBuku>
        ) : (
          <>
            <p className="t-penjelas">
              <b>Akhiri</b>: jadwal berhenti setelah hari ini dan tetap tercatat.{" "}
              <b>Jeda</b>: jadwal berhenti sementara dan bisa dilanjutkan.
            </p>
            {perHari
              .filter((h) => h.aturan.length > 0)
              .map(({ hari, aturan }) => (
                <div className="t-hari" key={hari}>
                  <h3 className="t-hari-nama">{NAMA_HARI[hari]}</h3>
                  <div>
                    {aturan.map((a) => (
                      <BarisAturan
                        key={a.id}
                        aturan={a}
                        hariIni={hariIni}
                        baru={a.id === idBaru}
                        sibuk={ubah.isPending && ubah.variables?.id === a.id}
                        onAksi={(aksi) =>
                          setTanya((lama) => ({
                            aksi,
                            aturan: a,
                            nomor: (lama?.nomor ?? 0) + 1,
                            buka: true,
                          }))
                        }
                        onLanjut={() => lanjutkan(a)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            {kosong.length > 0 && (
              <p className="t-libur">
                Tidak ada jadwal di {gabungHari(kosong.map((h) => h.hari))}.
              </p>
            )}
          </>
        )}
      </HalamanBuku>

      {tanya && (
        <DialogYakin
          key={tanya.nomor}
          buka={tanya.buka}
          judul={TEKS[tanya.aksi].judul(sebutAturan(tanya.aturan))}
          deskripsi={TEKS[tanya.aksi].isi}
          tombol={TEKS[tanya.aksi].tombol}
          jalankan={() => jalankan(tanya.aksi, tanya.aturan)}
          onTutup={() => setTanya({ ...tanya, buka: false })}
        />
      )}
    </>
  );
}

interface BarisAturanProps {
  aturan: AvailabilityRule;
  hariIni: string;
  baru: boolean;
  sibuk: boolean;
  onAksi: (aksi: Aksi) => void;
  onLanjut: () => void;
}

function BarisAturan({
  aturan,
  hariIni,
  baru,
  sibuk,
  onAksi,
  onLanjut,
}: BarisAturanProps) {
  const keadaan = keadaanAturan(aturan, hariIni);
  const sebutan = sebutAturan(aturan);
  const rentang = formatWallClockTimeRange(aturan.start_time, aturan.end_time);
  const { effective_from: dari, effective_to: sampai } = aturan;

  const lencana = {
    aktif: null,
    "belum-mulai": `Mulai ${formatJakartaShortDate(dari)}`,
    "hari-terakhir": "Berakhir hari ini",
    dijeda: "Dijeda",
    berakhir: sampai && `Berakhir ${formatJakartaShortDate(sampai)}`,
  }[keadaan];
  const masihJalan = keadaan !== "dijeda" && keadaan !== "berakhir";

  return (
    <div className="t-aturan">
      <div className="t-aturan-info">
        <p className="t-rentang">
          {baru ? <Stabilo>{rentang}</Stabilo> : rentang}
          {lencana && <span className="t-lencana">{lencana}</span>}
        </p>
        <p className="t-detail">
          Sesi {aturan.slot_duration_min} menit, {calcSlotCount(aturan)} jam per
          minggu. Berlaku sejak {formatJakartaDate(dari)}
          {sampai && ` sampai ${formatJakartaDate(sampai)}`}
        </p>
      </div>
      <div className="t-aksi">
        {keadaan === "aktif" && (
          <Tombol
            varian="batal"
            kecil
            aria-label={`Akhiri jadwal ${sebutan}`}
            onClick={() => onAksi("akhiri")}
          >
            Akhiri
          </Tombol>
        )}
        {masihJalan && (
          <Tombol
            varian="tenang"
            kecil
            aria-label={`Jeda jadwal ${sebutan}`}
            onClick={() => onAksi("jeda")}
          >
            Jeda
          </Tombol>
        )}
        {keadaan === "dijeda" && (
          <Tombol
            varian="garis"
            kecil
            sibuk={sibuk}
            aria-label={`Lanjutkan jadwal ${sebutan}`}
            onClick={onLanjut}
          >
            Lanjutkan
          </Tombol>
        )}
        {!masihJalan && (
          <Tombol
            varian="tenang"
            kecil
            className="t-hapus"
            aria-label={`Hapus jadwal ${sebutan}`}
            onClick={() => onAksi("hapus")}
          >
            Hapus
          </Tombol>
        )}
      </div>
    </div>
  );
}
