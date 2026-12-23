import type { ReactNode } from "react";
import { Cap } from "@/components/agenda/Cap";
import { Paraf } from "@/components/agenda/Paraf";
import { Stabilo } from "@/components/agenda/Stabilo";

interface Contoh {
  tanggal: string;
  jam: string;
  dosen: string;
  topik: string;
  status: string;
  /** Baris yang ditandai stabilo dan dicap waktu halaman dibuka. */
  baru?: boolean;
}

// Isi buku di latar belakang. Cuma contoh, bukan data dari server.
const CONTOH: Contoh[] = [
  { tanggal: "Sen, 5 Okt", jam: "09:00 - 09:30", dosen: "Budi Santoso, M.Kom.", topik: "Konsultasi KRS", status: "completed" },
  { tanggal: "Rab, 7 Okt", jam: "13:30 - 14:00", dosen: "Dr. Rina Wulandari", topik: "Judul skripsi", status: "completed" },
  { tanggal: "Kam, 8 Okt", jam: "10:00 - 10:30", dosen: "Siti Aminah, M.T.", topik: "Revisi laporan KP", status: "cancelled" },
  { tanggal: "Sen, 12 Okt", jam: "09:30 - 10:00", dosen: "Budi Santoso, M.Kom.", topik: "Nilai UTS", status: "no_show" },
  { tanggal: "Jum, 16 Okt", jam: "14:00 - 14:30", dosen: "Dr. Rina Wulandari", topik: "Bimbingan bab 2", status: "completed" },
  { tanggal: "Sel, 20 Okt", jam: "11:00 - 11:30", dosen: "Siti Aminah, M.T.", topik: "Proposal penelitian", status: "completed" },
  { tanggal: "Rab, 28 Okt", jam: "14:00 - 14:30", dosen: "Dr. Rina Wulandari", topik: "Bimbingan bab 3", status: "confirmed", baru: true },
  { tanggal: "Kam, 29 Okt", jam: "09:00 - 09:30", dosen: "Budi Santoso, M.Kom.", topik: "Konsultasi magang", status: "confirmed" },
  { tanggal: "Sen, 2 Nov", jam: "13:00 - 13:30", dosen: "Siti Aminah, M.T.", topik: "Rencana studi", status: "confirmed" },
];
const BARIS_KOSONG = 24;

interface LembarAgendaProps {
  judul: string;
  /** Tulisan kecil di kiri dan kanan atas lembar. */
  kode: [string, string];
  keterangan: string;
  /** Bagian bawah lembar, di bawah garis sobekan. */
  sobekan: ReactNode;
  children: ReactNode;
}

/** Tata letak halaman masuk dan daftar: selembar kertas di atas buku agenda. */
export function LembarAgenda({
  judul,
  kode,
  keterangan,
  sobekan,
  children,
}: LembarAgendaProps) {
  return (
    <div className="b">
      <BukuLatar />
      <header className="b-atas">
        <p className="b-merek">
          <b>SIKONS</b>
          <span>Buku agenda konsultasi dosen</span>
        </p>
      </header>
      <main className="b-tengah">
        <section className="b-lembar" aria-labelledby="judul-lembar">
          <span className="b-kawat" aria-hidden="true" />
          <span className="b-jepit" aria-hidden="true" />
          <div className="b-badan">
            <div className="b-kode">
              <span>{kode[0]}</span>
              <span>{kode[1]}</span>
            </div>
            <h1 id="judul-lembar" className="b-judul">
              <Stabilo tunda={450}>{judul}</Stabilo>
            </h1>
            <p className="b-sub">{keterangan}</p>
            {children}
          </div>
          <div className="b-sobek">{sobekan}</div>
        </section>
      </main>
    </div>
  );
}

function BukuLatar() {
  return (
    <div className="b-buku" aria-hidden="true">
      <span className="b-margin" />
      <div className="b-tabel">
        <div className="b-baris kepala">
          <span>Tanggal</span>
          <span>Jam</span>
          <span>Dosen</span>
          <span>Topik</span>
          <span>Status</span>
          <span>Paraf</span>
        </div>
        {CONTOH.map((c) => (
          <div className="b-baris" key={c.tanggal}>
            <span className="tgl angka">
              {c.baru ? <Stabilo tunda={1000}>{c.tanggal}</Stabilo> : c.tanggal}
            </span>
            <span className="angka">{c.jam}</span>
            <span>{c.dosen}</span>
            <span>{c.status === "cancelled" ? <s>{c.topik}</s> : c.topik}</span>
            <span className="overflow-visible">
              <Cap status={c.status} urut={c.baru} tunda={c.baru ? 1500 : undefined} />
            </span>
            {c.status === "completed" && <Paraf kunci={c.tanggal} label="Paraf" />}
          </div>
        ))}
        {Array.from({ length: BARIS_KOSONG }, (_, i) => (
          <div className="b-baris" key={i} />
        ))}
      </div>
    </div>
  );
}
