"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { DialogYakin } from "@/components/agenda/DialogYakin";
import { GagalMuat } from "@/components/agenda/GagalMuat";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { Kerangka } from "@/components/agenda/Kerangka";
import { Stabilo } from "@/components/agenda/Stabilo";
import {
  useAvailabilityExceptions,
  useDeleteAvailabilityException,
} from "@/hooks/useAvailability";
import type {
  AvailabilityException,
  SlotReconcileSummary,
} from "@/lib/api/types";
import { formatJakartaLongDate, formatWallClockTimeRange } from "@/lib/date";

interface DaftarPengecualianProps {
  dari: string;
  sampai: string;
  idBaru?: string;
  onBerubah: (judul: string, ringkasan: SlotReconcileSummary) => void;
}

/** Tanggal saat dosen tidak tersedia, di luar jadwal rutinnya. */
export function DaftarPengecualian({
  dari,
  sampai,
  idBaru,
  onBerubah,
}: DaftarPengecualianProps) {
  const { data, isError, refetch } = useAvailabilityExceptions(dari, sampai);
  const hapus = useDeleteAvailabilityException();
  const [tanya, setTanya] = useState<{
    item: AvailabilityException;
    nomor: number;
    buka: boolean;
  } | null>(null);

  if (isError) return <GagalMuat onCoba={() => refetch()} />;

  return (
    <>
      <HalamanBuku className="tanpa-margin" aria-labelledby="judul-pengecualian">
        {!data ? (
          <div className="t-pengecualian">
            <Kerangka lebar="70%" tinggi={40} />
          </div>
        ) : data.length === 0 ? (
          <p className="d-beres">
            Belum ada pengecualian. Tambahkan tanggal saat Anda rapat, cuti, atau
            berhalangan.
          </p>
        ) : (
          data.map((item) => {
            const tanggal = formatJakartaLongDate(item.exception_date);
            return (
              <div className="t-pengecualian" key={item.id}>
                <div className="min-w-0">
                  <p className="d-orang">
                    {item.id === idBaru ? <Stabilo>{tanggal}</Stabilo> : tanggal}
                  </p>
                  <p className="t-detail angka">
                    {item.is_full_day || !item.start_time || !item.end_time
                      ? "Seharian"
                      : formatWallClockTimeRange(item.start_time, item.end_time)}
                  </p>
                  <p className="d-topik">{item.reason}</p>
                </div>
                <button
                  type="button"
                  className="j-tutup"
                  aria-label={`Hapus pengecualian ${tanggal}`}
                  onClick={() =>
                    setTanya((lama) => ({
                      item,
                      nomor: (lama?.nomor ?? 0) + 1,
                      buka: true,
                    }))
                  }
                >
                  <Trash2 className="ic" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </HalamanBuku>

      {tanya && (
        <DialogYakin
          key={tanya.nomor}
          buka={tanya.buka}
          judul={`Hapus pengecualian ${formatJakartaLongDate(tanya.item.exception_date)}?`}
          deskripsi="Jam konsultasi di tanggal itu dibuka lagi sesuai jadwal rutin."
          tombol="Hapus"
          jalankan={async () => {
            const { slots } = await hapus.mutateAsync(tanya.item.id);
            onBerubah(
              `Pengecualian ${formatJakartaLongDate(tanya.item.exception_date)} dihapus`,
              slots
            );
          }}
          onTutup={() => setTanya({ ...tanya, buka: false })}
        />
      )}
    </>
  );
}
