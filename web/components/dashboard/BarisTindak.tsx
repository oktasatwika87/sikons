import { BarisLipat } from "@/components/agenda/BarisLipat";
import { Cap } from "@/components/agenda/Cap";
import { Paraf } from "@/components/agenda/Paraf";
import { Tombol } from "@/components/agenda/Tombol";
import type { GerakBaris } from "@/hooks/useGerakBaris";
import type { BookingResponse } from "@/lib/api/types";
import { formatTanggalSingkat, formatTimeRange } from "@/lib/date";

interface BarisTindakProps {
  konsultasi: BookingResponse;
  gerak?: GerakBaris;
  onSelesai: () => void;
  onAbsen: () => void;
}

/** Sesi yang sudah lewat dan menunggu ditandai dosen. */
export function BarisTindak({
  konsultasi,
  gerak,
  onSelesai,
  onAbsen,
}: BarisTindakProps) {
  const { id, slot, student, topic } = konsultasi;
  const jadwal = `${formatTanggalSingkat(slot.start_at)}, ${formatTimeRange(slot.start_at, slot.end_at)}`;
  const sebutan = `${student?.full_name}, ${jadwal}`;

  return (
    <BarisLipat tutup={gerak?.susut}>
      <div className="d-tindak">
        <div>
          <p className="angka text-[15px]/5 font-bold">{jadwal}</p>
          <p className="d-orang mt-1">
            {student?.full_name}
            {student?.identity_number && (
              <small>, NIM {student.identity_number}</small>
            )}
          </p>
          <p className="d-topik">{topic}</p>
        </div>
        <div className="d-tindak-aksi">
          {gerak ? (
            <>
              <Cap status={gerak.status} urut />
              {gerak.status === "completed" && (
                <Paraf kunci={id} label="Diparaf Anda" tulis />
              )}
            </>
          ) : (
            <>
              <Tombol
                varian="garis"
                kecil
                aria-label={`Tandai selesai: ${sebutan}`}
                onClick={onSelesai}
              >
                Tandai selesai
              </Tombol>
              <Tombol
                varian="tenang"
                kecil
                aria-label={`Tidak hadir: ${sebutan}`}
                onClick={onAbsen}
              >
                Tidak hadir
              </Tombol>
            </>
          )}
        </div>
      </div>
    </BarisLipat>
  );
}
