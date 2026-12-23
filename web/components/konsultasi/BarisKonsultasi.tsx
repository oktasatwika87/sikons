import { Lock } from "lucide-react";
import { BarisLipat } from "@/components/agenda/BarisLipat";
import { Cap } from "@/components/agenda/Cap";
import { Paraf } from "@/components/agenda/Paraf";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { Tombol } from "@/components/agenda/Tombol";
import type { GerakBaris } from "@/hooks/useGerakBaris";
import type { BookingResponse } from "@/lib/api/types";
import { isBookingCancelable } from "@/lib/booking";
import {
  formatJakartaShortDate,
  formatTanggalSingkat,
  formatTimeRange,
  isSameJakartaDay,
  namaHariSingkat,
} from "@/lib/date";
import { cn } from "@/lib/utils";

interface BarisKonsultasiProps {
  konsultasi: BookingResponse;
  /** Baris pertama di tanggalnya. Cuma baris ini yang menulis tanggal. */
  awalTanggal: boolean;
  /** Baris paling atas di halaman buku. */
  palingAtas: boolean;
  peran: "student" | "lecturer";
  sekarang: Date;
  gerak?: GerakBaris;
  onBatal?: (konsultasi: BookingResponse) => void;
}

/** Satu baris konsultasi di halaman buku, untuk mahasiswa maupun dosen. */
export function BarisKonsultasi({
  konsultasi,
  awalTanggal,
  palingAtas,
  peran,
  sekarang,
  gerak,
  onBatal,
}: BarisKonsultasiProps) {
  const { slot, topic, description, lecturer_note } = konsultasi;
  const status = gerak?.status ?? konsultasi.status;
  const [angka, bulan] = formatJakartaShortDate(slot.start_at).split(" ");
  const orang = peran === "student" ? konsultasi.lecturer : konsultasi.student;
  const nim =
    peran === "lecturer" && orang?.identity_number
      ? `NIM ${orang.identity_number}`
      : null;

  return (
    <BarisLipat tutup={gerak?.susut}>
      <div className={cn("g-baris", awalTanggal && !palingAtas && "awal")}>
        <div className="g-tgl">
          {awalTanggal && (
            <>
              <b>{angka}</b>
              <span>
                {namaHariSingkat(slot.start_at)}, {bulan}
              </span>
              {isSameJakartaDay(slot.start_at, sekarang) && <i>Hari ini</i>}
            </>
          )}
        </div>
        <p className="g-jam">{formatTimeRange(slot.start_at, slot.end_at)}</p>
        <p className="g-dosen">
          {orang?.full_name}
          {nim && <small className="angka">{nim}</small>}
        </p>
        <div className="g-topik" data-dosen={[orang?.full_name, nim].filter(Boolean).join(", ")}>
          <p
            className={cn(
              "g-topik-teks",
              status === "cancelled" && (gerak ? "dicoret" : "batal-lama")
            )}
          >
            {topic}
          </p>
          {description && <p className="f-kecil line-clamp-2">{description}</p>}
          {/* Backend tidak mengirim catatan ke mahasiswa. Ini lapis kedua. */}
          {peran === "lecturer" && lecturer_note && (
            <div className="g-catatan">
              <p className="g-catatan-label">
                <Lock className="ic" strokeWidth={1.75} aria-hidden="true" />
                Catatan Anda
              </p>
              <p>{lecturer_note}</p>
            </div>
          )}
        </div>
        <div className="g-kaki">
          <div className="g-status">
            <Cap status={status} urut={!!gerak} />
          </div>
          <div className="g-ujung">
            <Ujung
              konsultasi={konsultasi}
              status={status}
              peran={peran}
              sekarang={sekarang}
              onBatal={onBatal}
            />
          </div>
        </div>
      </div>
    </BarisLipat>
  );
}

type UjungProps = Pick<
  BarisKonsultasiProps,
  "konsultasi" | "peran" | "sekarang" | "onBatal"
> & { status: BookingResponse["status"] };

/** Kolom paling kanan: paraf, atau aksi yang masih mungkin. */
function Ujung({ konsultasi, status, peran, sekarang, onBatal }: UjungProps) {
  const { slot, lecturer } = konsultasi;
  if (status === "completed") {
    const label =
      peran === "lecturer" ? "Diparaf Anda" : `Diparaf ${lecturer?.full_name}`;
    return <Paraf kunci={konsultasi.id} label={label} />;
  }
  if (status !== "confirmed") return null;

  const sudahLewat = new Date(slot.start_at) <= sekarang;
  const jadwal = `${formatTanggalSingkat(slot.start_at)}, ${formatTimeRange(slot.start_at, slot.end_at)}`;

  if (peran === "lecturer") {
    if (!sudahLewat) return null;
    return (
      <TautanTombol
        varian="garis"
        kecil
        href="/dashboard"
        aria-label={`Tandai konsultasi ${jadwal}`}
      >
        Tandai
      </TautanTombol>
    );
  }

  if (sudahLewat) return <small>Menunggu dosen</small>;
  const bisaBatal = isBookingCancelable(new Date(slot.start_at));
  return (
    <>
      <Tombol
        varian="batal"
        disabled={!bisaBatal}
        aria-label={`Batalkan konsultasi ${jadwal}`}
        onClick={() => onBatal?.(konsultasi)}
      >
        Batalkan
      </Tombol>
      {!bisaBatal && <small>Kurang dari 3 jam lagi</small>}
    </>
  );
}
