import type { MouseEvent } from "react";
import { Cap } from "@/components/agenda/Cap";
import type { Slot } from "@/lib/api/types";
import { kalimatLibur, type HariJadwal, type Jam, type Minggu } from "@/lib/jadwal";
import { cn } from "@/lib/utils";

export interface JamDipilih {
  slot: Slot;
  /** Titik klik di dalam kotak jam, tempat tintanya mulai menyebar. */
  titik?: { x: number; y: number };
}

interface HalamanMingguProps {
  minggu: Minggu;
  dipilih: JamDipilih | null;
  /** False untuk dosen dan admin: jadwalnya cuma bisa dilihat. */
  bolehPesan: boolean;
  onPilih: (pilihan: JamDipilih) => void;
  /** Id slot yang baru saja keburu dipesan orang lain, supaya selnya bergetar. */
  goyang: string | null;
  onSelesaiGoyang: () => void;
}

/**
 * Jadwal satu minggu. Di layar lebar bentuknya tabel hari dan jam, di HP jadi
 * daftar per hari. Perubahan bentuknya diurus CSS (kelas j-).
 */
export function HalamanMinggu({ minggu, ...sisa }: HalamanMingguProps) {
  const libur = kalimatLibur(minggu);
  const kolom = minggu.hari
    .map((h) => (h.jam.length > 0 ? "minmax(0, 1fr)" : "64px"))
    .join(" ");

  return (
    <>
      <div className="j-grid" style={{ gridTemplateColumns: `78px ${kolom}` }}>
        <div className="j-margin" aria-hidden="true">
          <div className="j-kepala-hari" />
          {minggu.baris.map((waktu, i) => (
            <div key={i} className={cn("j-m", !waktu && "jeda")}>
              {waktu}
            </div>
          ))}
        </div>
        {minggu.hari.map((hari) => (
          <KolomHari
            key={hari.kunci}
            hari={hari}
            baris={minggu.baris}
            {...sisa}
          />
        ))}
      </div>
      {libur && <p className="j-libur">{libur}</p>}
    </>
  );
}

interface KolomHariProps extends Omit<HalamanMingguProps, "minggu"> {
  hari: HariJadwal;
  baris: Minggu["baris"];
}

function KolomHari({ hari, baris, ...sisa }: KolomHariProps) {
  const ada = hari.jam.length > 0;
  return (
    <div
      role="group"
      className={cn("j-hari", hari.hariIni && "ini", !ada && "tanpa")}
      aria-label={
        hari.namaPanjang +
        (hari.hariIni ? ", hari ini" : "") +
        (ada ? "" : ", tidak ada jam")
      }
    >
      <div className="j-kepala-hari">
        <span className="j-nama">
          {hari.nama}
          <span className="j-bln">, {hari.bulan}</span>
        </span>
        <b>{hari.angka}</b>
        {hari.hariIni && ada && <i>Hari ini</i>}
      </div>
      {ada && (
        <div className="j-sel">
          {baris.map((waktu, i) => {
            const jam = hari.jam.find((j) => j.waktu === waktu);
            if (!jam) {
              return (
                <div
                  key={i}
                  className={cn("j-garis", !waktu && "jeda")}
                  aria-hidden="true"
                />
              );
            }
            return (
              <TombolJam
                key={jam.slot.id}
                jam={jam}
                namaHari={hari.namaPanjang}
                {...sisa}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

const KATA_STATUS: Record<Jam["status"], string> = {
  kosong: "kosong",
  terisi: "terisi",
  milik: "sudah kamu pesan",
};

interface TombolJamProps extends Omit<HalamanMingguProps, "minggu"> {
  jam: Jam;
  namaHari: string;
}

function TombolJam({
  jam,
  namaHari,
  dipilih: pilihan,
  bolehPesan,
  onPilih,
  goyang,
  onSelesaiGoyang,
}: TombolJamProps) {
  // Begitu pesanannya masuk, jam ini jadi milik pengguna dan bukan pilihan lagi.
  const dipilih =
    jam.status === "kosong" && pilihan?.slot.id === jam.slot.id ? pilihan : null;
  // Getarnya menunggu data baru, waktu jam ini benar-benar sudah terisi.
  const keburu = goyang === jam.slot.id && jam.status === "terisi";
  const klik = (e: MouseEvent<HTMLButtonElement>) => {
    const kotak = e.currentTarget.firstElementChild!.getBoundingClientRect();
    // detail 0 artinya ditekan lewat papan ketik, jadi tidak ada titik kliknya.
    const titik =
      e.detail > 0
        ? { x: e.clientX - kotak.left, y: e.clientY - kotak.top }
        : undefined;
    onPilih({ slot: jam.slot, titik });
  };

  return (
    <button
      type="button"
      className={cn(
        "j-jam",
        jam.status === "terisi" && "terisi",
        jam.status === "milik" && "milik",
        dipilih && "dipilih",
        keburu && "goyang baru-terisi"
      )}
      disabled={!bolehPesan || jam.status !== "kosong"}
      aria-pressed={!!dipilih}
      aria-label={`${namaHari} pukul ${jam.waktu}, ${KATA_STATUS[jam.status]}`}
      onClick={klik}
      onAnimationEnd={(e) => {
        // "sapu" itu garis coretnya, gerak terakhir dari rangkaian ini.
        if (keburu && e.animationName === "sapu") onSelesaiGoyang();
      }}
    >
      <span className="j-kotak">
        <span
          className="j-tinta"
          style={{ left: dipilih?.titik?.x ?? "50%", top: dipilih?.titik?.y ?? "50%" }}
        />
        <span className="j-waktu">{jam.waktu}</span>
        {jam.status === "terisi" && <span className="j-ket-sel">Terisi</span>}
        {dipilih && <span className="j-ket-sel">Dipilih</span>}
        {jam.status === "milik" && <Cap status="confirmed" />}
      </span>
    </button>
  );
}
