"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, useReducedMotion, type Variants } from "motion/react";
import * as m from "motion/react-m";
import {
  ChevronLeft,
  Clock,
  Info,
  Lock,
  MapPin,
  SquareCheck,
  type LucideIcon,
} from "lucide-react";
import { GagalMuat } from "@/components/agenda/GagalMuat";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { KepalaHalaman } from "@/components/agenda/KepalaHalaman";
import { Kerangka } from "@/components/agenda/Kerangka";
import { KosongBuku } from "@/components/agenda/KosongBuku";
import { Spanduk } from "@/components/agenda/Spanduk";
import { TabPembatas, idTab } from "@/components/agenda/TabPembatas";
import {
  LembarBooking,
  type SebabGagal,
} from "@/components/booking/LembarBooking";
import { useApiFetch } from "@/hooks/useApiFetch";
import { useSekarang } from "@/hooks/useSekarang";
import { ApiError } from "@/lib/api/errors";
import type {
  BookingListResponse,
  Lecturer,
  LecturerSlotsResponse,
  Slot,
} from "@/lib/api/types";
import { useAuth } from "@/lib/auth/AuthContext";
import { formatJakartaTime, formatTanggalBulanPanjang } from "@/lib/date";
import {
  durasiMenit,
  kalimatRingkas,
  rentangHorizon,
  susunMinggu,
  type Minggu,
} from "@/lib/jadwal";
import { HalamanMinggu, type JamDipilih } from "./HalamanMinggu";

const ID_PANEL = "jadwal-minggu";
/** Waktu untuk melihat tinta menyebar sebelum formulirnya terbuka. */
const JEDA_TINTA = 180;

/**
 * Gerak ganti minggu, seperti membalik halaman. `arah` 1 kalau maju dan -1
 * kalau mundur: halaman lama keluar ke satu sisi, yang baru masuk dari sisi
 * sebaliknya.
 */
const GERAK_MINGGU: Variants = {
  masuk: (arah: number) => ({ opacity: 0, x: 24 * arah }),
  diam: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: [0.2, 0.7, 0.2, 1] },
  },
  keluar: (arah: number) => ({
    opacity: 0,
    x: -24 * arah,
    transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
  }),
};

/** Jadwal satu dosen, mingguan, tempat mahasiswa memilih jam konsultasi. */
export function JadwalDosen({ lecturerId }: { lecturerId: string }) {
  const { auth } = useAuth();
  const ambil = useApiFetch();
  const router = useRouter();
  const gerakDikurangi = useReducedMotion();
  const sekarang = useSekarang();
  const peran = auth.status === "authenticated" ? auth.user?.role : undefined;

  const [kunciMinggu, setKunciMinggu] = useState<string | null>(null);
  const [arah, setArah] = useState(1);
  const [dipilih, setDipilih] = useState<JamDipilih | null>(null);
  // Nomor naik tiap lembar dibuka dan jadi key-nya, supaya formulirnya mulai
  // dari kosong. Slotnya tetap disimpan selama lembar bergerak keluar.
  const [lembar, setLembar] = useState<{
    slot: Slot;
    nomor: number;
    buka: boolean;
  } | null>(null);
  const [keburu, setKeburu] = useState<{ slot: Slot; sebab: SebabGagal } | null>(null);
  const [goyang, setGoyang] = useState<string | null>(null);

  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(jeda.current), []);

  const dosen = useQuery<Lecturer>({
    queryKey: ["lecturer", lecturerId],
    queryFn: () => ambil<Lecturer>(`/lecturers/${lecturerId}`),
  });

  // Slot diambil sekali untuk seluruh horizon, jadi jumlah jam kosong di tiap
  // tab minggu bisa dihitung tanpa bertanya lagi ke server.
  const { from, to } = rentangHorizon(sekarang);
  const rentang = { from: from.toISOString(), to: to.toISOString() };
  const slot = useQuery<LecturerSlotsResponse>({
    queryKey: ["lecturer", lecturerId, "slots", rentang],
    queryFn: () =>
      ambil<LecturerSlotsResponse>(
        `/lecturers/${lecturerId}/slots?${new URLSearchParams(rentang)}`
      ),
    refetchOnWindowFocus: true,
  });

  const saringan = { status: "confirmed", per_page: "100", order: "asc" };
  const pesanan = useQuery<BookingListResponse>({
    queryKey: ["bookings", saringan],
    queryFn: () =>
      ambil<BookingListResponse>(`/bookings?${new URLSearchParams(saringan)}`),
    enabled: peran === "student",
  });

  const daftarSlot = slot.data?.slots;
  const daftarPesanan = pesanan.data?.bookings;
  const minggu = useMemo(() => {
    if (!daftarSlot) return null;
    const milik = new Set(daftarPesanan?.map((b) => b.slot.id));
    return susunMinggu(daftarSlot, sekarang, milik);
  }, [daftarSlot, daftarPesanan, sekarang]);

  const pilihJam = (pilihan: JamDipilih) => {
    if (auth.status === "loading") return;
    if (!peran) {
      router.push(`/login?next=${encodeURIComponent(`/dosen/${lecturerId}`)}`);
      return;
    }
    setKeburu(null);
    setGoyang(null);
    setDipilih(pilihan);
    clearTimeout(jeda.current);
    jeda.current = setTimeout(
      () =>
        setLembar((lama) => ({
          slot: pilihan.slot,
          nomor: (lama?.nomor ?? 0) + 1,
          buka: true,
        })),
      gerakDikurangi ? 0 : JEDA_TINTA
    );
  };

  const tutupLembar = () => {
    setLembar((lama) => lama && { ...lama, buka: false });
    setDipilih(null);
  };

  const jamKeburu = (slot: Slot, sebab: SebabGagal) => {
    tutupLembar();
    setKeburu({ slot, sebab });
    if (sebab === "dipesan") setGoyang(slot.id);
  };

  if (dosen.isError) {
    const tidakAda =
      dosen.error instanceof ApiError && dosen.error.is("NOT_FOUND");
    return (
      <>
        <TautanBalik />
        {tidakAda ? (
          <HalamanBuku aria-label="Jadwal dosen">
            <KosongBuku
              judul="Dosen tidak ditemukan"
              aksi={
                <Link className="f-tautan mt-2" href="/dosen">
                  Lihat semua dosen
                </Link>
              }
            >
              Alamatnya mungkin salah, atau dosennya sudah tidak terdaftar.
            </KosongBuku>
          </HalamanBuku>
        ) : (
          <GagalMuat onCoba={() => dosen.refetch()} />
        )}
      </>
    );
  }

  // Kalau minggu ini sudah tidak punya jam, langsung buka minggu berikutnya
  // yang ada isinya.
  const tampil =
    minggu?.find((m) => m.kunci === kunciMinggu) ??
    minggu?.find((m) => m.baris.length > 0) ??
    minggu?.[0];
  const bolehPesan = peran !== "lecturer" && peran !== "admin";

  const gantiMinggu = (kunci: string) => {
    if (!tampil || kunci === tampil.kunci) return;
    // Kuncinya YYYY-MM-DD, jadi urutan teksnya sama dengan urutan tanggal.
    setArah(kunci > tampil.kunci ? 1 : -1);
    setKunciMinggu(kunci);
  };

  return (
    <>
      <TautanBalik />
      <KepalaHalaman
        className="j-kepala"
        kode={
          dosen.data ? (
            `Jadwal konsultasi, ${dosen.data.department}`
          ) : (
            <Kerangka lebar={180} tinggi={18} />
          )
        }
        judul={dosen.data?.full_name ?? <Kerangka lebar={280} tinggi={40} />}
        ringkas={
          minggu && tampil ? (
            <Ringkas minggu={tampil} pertama={tampil === minggu[0]} />
          ) : (
            !slot.isError && <Kerangka lebar="min(420px, 80vw)" tinggi={28} />
          )
        }
        aksi={
          <Keterangan
            slot={daftarSlot ?? []}
            ruang={dosen.data?.room}
            bolehPesan={bolehPesan}
          />
        }
      />
      {dosen.data?.bio && (
        <p className="f-kecil -mt-4 mb-6 max-w-[620px]">{dosen.data.bio}</p>
      )}

      {keburu && (
        <SpandukKeburu
          key={keburu.slot.id}
          {...keburu}
          onTutup={() => setKeburu(null)}
        />
      )}

      {slot.isError && !minggu ? (
        <GagalMuat onCoba={() => slot.refetch()} />
      ) : !minggu || !tampil ? (
        <KerangkaJadwal />
      ) : (
        <>
          <TabPembatas
            varian="minggu"
            label="Pilih minggu"
            idPanel={ID_PANEL}
            nilai={tampil.kunci}
            onGanti={gantiMinggu}
            tab={minggu.map((m) => ({
              id: m.kunci,
              label: m.label,
              jumlah: m.jumlahKosong,
              warna: "kertas",
              ariaLabel: `${m.label}, ${m.jumlahKosong} jam kosong`,
            }))}
          />
          <section
            id={ID_PANEL}
            className="j-halaman"
            role="tabpanel"
            aria-labelledby={idTab(ID_PANEL, tampil.kunci)}
          >
            <div className="j-bingkai">
              <AnimatePresence mode="wait" initial={false} custom={arah}>
                <m.div
                  key={tampil.kunci}
                  custom={arah}
                  variants={GERAK_MINGGU}
                  initial="masuk"
                  animate="diam"
                  exit="keluar"
                >
                  {tampil.baris.length > 0 ? (
                    <HalamanMinggu
                      minggu={tampil}
                      dipilih={dipilih}
                      goyang={goyang}
                      onSelesaiGoyang={() => setGoyang(null)}
                      bolehPesan={bolehPesan}
                      onPilih={pilihJam}
                    />
                  ) : (
                    <MingguKosong
                      minggu={tampil}
                      semua={minggu}
                      onPindah={gantiMinggu}
                    />
                  )}
                </m.div>
              </AnimatePresence>
            </div>
            <Legenda bolehPesan={bolehPesan} mahasiswa={peran === "student"} />
          </section>
        </>
      )}

      {dosen.data && lembar && (
        <LembarBooking
          key={lembar.nomor}
          buka={lembar.buka}
          slot={lembar.slot}
          lecturerId={lecturerId}
          lecturerName={dosen.data.full_name}
          terjadwal={
            daftarPesanan?.filter((b) => new Date(b.slot.start_at) > sekarang) ?? []
          }
          onTutup={tutupLembar}
          onKeburu={(sebab) => jamKeburu(lembar.slot, sebab)}
        />
      )}
    </>
  );
}

interface SpandukKeburuProps {
  slot: Slot;
  sebab: SebabGagal;
  onTutup: () => void;
}

/** Penjelasan kenapa jam yang tadi dipilih tidak jadi dipesan. */
function SpandukKeburu({ slot, sebab, onTutup }: SpandukKeburuProps) {
  const wadah = useRef<HTMLDivElement>(null);
  // Di HP pengguna bisa sedang jauh di bawah waktu memilih jam.
  useEffect(() => {
    wadah.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const kapan = `${formatTanggalBulanPanjang(slot.start_at)} pukul ${formatJakartaTime(slot.start_at)}`;
  return (
    <div className="j-lipat scroll-mt-4" ref={wadah}>
      <div>
        <Spanduk
          varian="galat"
          className="j-spanduk"
          judul={
            sebab === "dipesan"
              ? "Jam itu baru saja dipesan mahasiswa lain"
              : "Jam itu baru saja ditutup dosen"
          }
          onTutup={onTutup}
        >
          {kapan} {sebab === "dipesan" ? "sudah terisi" : "sudah tidak tersedia"}.
          Pilih jam lain di halaman ini.
        </Spanduk>
      </div>
    </div>
  );
}

function TautanBalik() {
  return (
    <Link className="j-balik" href="/dosen">
      <ChevronLeft className="ic" strokeWidth={1.75} aria-hidden="true" />
      Cari dosen
    </Link>
  );
}

function Ringkas({ minggu, pertama }: { minggu: Minggu; pertama: boolean }) {
  return kalimatRingkas(minggu, pertama).map(({ teks, tebal }, i) =>
    tebal ? <b key={i}>{teks}</b> : <span key={i}>{teks}</span>
  );
}

function teksDurasi(slot: Slot[]): string {
  if (slot.length === 0) return "Jam dalam WIB";
  const durasi = slot.map(durasiMenit);
  const min = Math.min(...durasi);
  const maks = Math.max(...durasi);
  return min === maks
    ? `Jam dalam WIB, sesi ${min} menit`
    : `Jam dalam WIB, sesi ${min} sampai ${maks} menit`;
}

interface KeteranganProps {
  slot: Slot[];
  ruang?: string;
  bolehPesan: boolean;
}

function Keterangan({ slot, ruang, bolehPesan }: KeteranganProps) {
  const isi: [LucideIcon, string][] = [
    [Clock, teksDurasi(slot)],
    [Lock, "Pemesanan ditutup 60 menit sebelum sesi"],
    [SquareCheck, "Maksimal 3 konsultasi aktif"],
  ];
  if (ruang) isi.push([MapPin, ruang]);
  if (!bolehPesan) isi.push([Info, "Pemesanan hanya untuk akun mahasiswa"]);

  return (
    <ul className="j-ket" aria-label="Keterangan jadwal">
      {isi.map(([Ikon, teks]) => (
        <li key={teks}>
          <Ikon className="ic" strokeWidth={1.75} aria-hidden="true" />
          {teks}
        </li>
      ))}
    </ul>
  );
}

interface MingguKosongProps {
  minggu: Minggu;
  semua: Minggu[];
  onPindah: (kunci: string) => void;
}

function MingguKosong({ minggu, semua, onPindah }: MingguKosongProps) {
  const adaKosong = semua.find((m) => m.jumlahKosong > 0);
  return (
    <div className="j-kosong">
      <b>Tidak ada jam konsultasi di minggu ini</b>
      <p>
        Jam untuk {minggu.label} belum dibuka atau sudah lewat. Jam yang dibuka
        nanti muncul di halaman ini.
      </p>
      {adaKosong && (
        <button
          type="button"
          className="f-tautan"
          onClick={() => onPindah(adaKosong.kunci)}
        >
          Lihat jam kosong di {adaKosong.label}
        </button>
      )}
    </div>
  );
}

interface LegendaProps {
  bolehPesan: boolean;
  mahasiswa: boolean;
}

function Legenda({ bolehPesan, mahasiswa }: LegendaProps) {
  return (
    <div className="j-kaki-hal">
      <span>
        <span className="j-contoh kosong" aria-hidden="true" />
        {bolehPesan ? "Kosong, pilih untuk memesan" : "Kosong"}
      </span>
      <span>
        <span className="j-contoh terisi" aria-hidden="true" />
        Terisi
      </span>
      {mahasiswa && (
        <span>
          <span className="j-contoh milik" aria-hidden="true" />
          Pesananmu
        </span>
      )}
    </div>
  );
}

function KerangkaJadwal() {
  return (
    <div className="j-halaman" aria-busy="true" aria-label="Memuat jadwal">
      <div className="grid grid-cols-3 gap-4 py-5 pr-4 pl-[94px] md:grid-cols-7">
        {Array.from({ length: 21 }, (_, i) => (
          <Kerangka key={i} tinggi={40} />
        ))}
      </div>
    </div>
  );
}
