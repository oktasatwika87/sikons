"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Plus } from "lucide-react";
import { GagalMuat } from "@/components/agenda/GagalMuat";
import { GERAK_BALIK } from "@/components/agenda/gerak";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { KepalaHalaman } from "@/components/agenda/KepalaHalaman";
import { KerangkaBaris } from "@/components/agenda/KerangkaBaris";
import { KolomBuku } from "@/components/agenda/KolomBuku";
import { KosongBuku } from "@/components/agenda/KosongBuku";
import { PindahHalaman } from "@/components/agenda/PindahHalaman";
import { TabPembatas, idTab, type WarnaTab } from "@/components/agenda/TabPembatas";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { useApiFetch } from "@/hooks/useApiFetch";
import { useGerakBaris } from "@/hooks/useGerakBaris";
import { useKonsultasiTerjadwal } from "@/hooks/useKonsultasiTerjadwal";
import { useSekarang } from "@/hooks/useSekarang";
import type { BookingListResponse, BookingResponse } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/AuthContext";
import { formatJakartaTime, jakartaDateKey, sebutTanggal } from "@/lib/date";
import { BarisKonsultasi } from "./BarisKonsultasi";
import { DialogBatal } from "./DialogBatal";

const ID_PANEL = "daftar-konsultasi";
const PER_HALAMAN = 20;

interface TabStatus {
  id: string;
  label: string;
  warna: WarnaTab;
  kosong: string;
}

const TAB: TabStatus[] = [
  {
    id: "confirmed",
    label: "Terjadwal",
    warna: "biru",
    kosong: "Tidak ada konsultasi terjadwal",
  },
  {
    id: "completed",
    label: "Selesai",
    warna: "hijau",
    kosong: "Belum ada konsultasi yang selesai",
  },
  {
    id: "cancelled",
    label: "Dibatalkan",
    warna: "merah",
    kosong: "Tidak ada konsultasi yang dibatalkan",
  },
  {
    id: "no_show",
    label: "Tidak hadir",
    warna: "oranye",
    kosong: "Tidak ada catatan tidak hadir",
  },
  { id: "all", label: "Semua", warna: "kertas", kosong: "Belum ada konsultasi" },
];

/** Parameter GET /bookings untuk satu tab. Terjadwal urut dari yang terdekat. */
function saringanTab(status: string): Record<string, string> {
  if (status === "all") return {};
  return status === "confirmed" ? { status, order: "asc" } : { status };
}

/** Riwayat konsultasi milik mahasiswa atau dosen. Tab dan halaman ada di URL. */
export function DaftarKonsultasi() {
  const { auth } = useAuth();
  const ambil = useApiFetch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sekarang = useSekarang();
  const { gerak, jalankan, muatUlang } = useGerakBaris();

  const [arah, setArah] = useState(1);
  const [batal, setBatal] = useState<{
    konsultasi: BookingResponse;
    nomor: number;
    buka: boolean;
  } | null>(null);

  const peran = auth.user?.role === "student" ? "student" : "lecturer";
  const tab = TAB.find((t) => t.id === searchParams.get("status")) ?? TAB[0];
  const halaman = Math.max(1, Math.floor(Number(searchParams.get("page"))) || 1);

  const saringan = {
    ...saringanTab(tab.id),
    page: String(halaman),
    per_page: String(PER_HALAMAN),
  };
  const daftar = useQuery<BookingListResponse>({
    queryKey: ["bookings", saringan],
    queryFn: () =>
      ambil<BookingListResponse>(`/bookings?${new URLSearchParams(saringan)}`),
  });

  const jumlah = useQueries({
    queries: TAB.map(({ id }) => {
      const hitung = { ...(id !== "all" && { status: id }), per_page: "1" };
      return {
        queryKey: ["bookings", "jumlah", id],
        queryFn: () =>
          ambil<BookingListResponse>(`/bookings?${new URLSearchParams(hitung)}`),
      };
    }),
  });

  const pindah = (status: string, page: number) => {
    const params = new URLSearchParams();
    if (status !== TAB[0].id) params.set("status", status);
    if (page > 1) params.set("page", String(page));
    router.replace(`${pathname}${params.size ? `?${params}` : ""}`, {
      scroll: false,
    });
  };

  const gantiTab = (id: string) => {
    const urutan = (x: string) => TAB.findIndex((t) => t.id === x);
    setArah(urutan(id) > urutan(tab.id) ? 1 : -1);
    pindah(id, 1);
  };

  const gantiHalaman = (tuju: number) => {
    setArah(tuju > halaman ? 1 : -1);
    pindah(tab.id, tuju);
  };

  const tutupDialog = () => setBatal((lama) => lama && { ...lama, buka: false });
  const isi = daftar.data?.bookings;

  return (
    <>
      <KepalaHalaman
        judul="Konsultasi"
        ringkas={<Ringkas peran={peran} sekarang={sekarang} />}
        aksi={
          peran === "student" && (
            <TautanTombol href="/dosen">
              <Plus className="ic" strokeWidth={1.75} aria-hidden="true" />
              Pesan konsultasi
            </TautanTombol>
          )
        }
      />

      <TabPembatas
        label="Status konsultasi"
        idPanel={ID_PANEL}
        nilai={tab.id}
        onGanti={gantiTab}
        tab={TAB.map((t, i) => ({ ...t, jumlah: jumlah[i].data?.total }))}
      />
      <HalamanBuku
        id={ID_PANEL}
        role="tabpanel"
        aria-labelledby={idTab(ID_PANEL, tab.id)}
      >
        <KolomBuku
          judul={[
            "Tanggal",
            "Jam",
            peran === "student" ? "Dosen" : "Mahasiswa",
            peran === "student" ? "Topik" : "Topik dan catatan",
            "Status",
            tab.id === "completed" || tab.id === "all" ? "Paraf" : "",
          ]}
        />
        <div className="overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={arah}>
            <m.div
              key={`${tab.id}-${halaman}`}
              custom={arah}
              variants={GERAK_BALIK}
              initial="masuk"
              animate="diam"
              exit="keluar"
            >
              {daftar.isError ? (
                <div className="g-kosong">
                  <GagalMuat onCoba={() => daftar.refetch()} />
                </div>
              ) : !isi ? (
                <KerangkaBaris />
              ) : isi.length === 0 ? (
                <Kosong
                  judul={tab.kosong}
                  peran={peran}
                  halaman={halaman}
                  onAwal={() => gantiHalaman(1)}
                />
              ) : (
                isi.map((k, i) => (
                  <BarisKonsultasi
                    key={k.id}
                    konsultasi={k}
                    palingAtas={i === 0}
                    awalTanggal={
                      i === 0 ||
                      jakartaDateKey(isi[i - 1].slot.start_at) !==
                        jakartaDateKey(k.slot.start_at)
                    }
                    peran={peran}
                    sekarang={sekarang}
                    gerak={gerak[k.id]}
                    onBatal={(konsultasi) =>
                      setBatal((lama) => ({
                        konsultasi,
                        nomor: (lama?.nomor ?? 0) + 1,
                        buka: true,
                      }))
                    }
                  />
                ))
              )}
            </m.div>
          </AnimatePresence>
        </div>
        <div className="g-sisa" aria-hidden="true" />
        <div className="g-sisa" aria-hidden="true" />
      </HalamanBuku>

      {daftar.data && (
        <PindahHalaman
          label="Halaman konsultasi"
          halaman={halaman}
          totalHalaman={Math.ceil(daftar.data.total / PER_HALAMAN)}
          onPindah={gantiHalaman}
        />
      )}

      {batal && (
        <DialogBatal
          key={batal.nomor}
          buka={batal.buka}
          konsultasi={batal.konsultasi}
          onTutup={tutupDialog}
          onBasi={muatUlang}
          onBerhasil={() => {
            tutupDialog();
            jalankan(batal.konsultasi.id, "cancelled", tab.id === "confirmed");
          }}
        />
      )}
    </>
  );
}

interface RingkasProps {
  peran: "student" | "lecturer";
  sekarang: Date;
}

function Ringkas({ peran, sekarang }: RingkasProps) {
  const { data } = useKonsultasiTerjadwal();
  if (!data) return <>&nbsp;</>;

  const nanti = data.bookings.filter((b) => new Date(b.slot.start_at) > sekarang);
  if (peran === "lecturer") {
    const lewat = data.bookings.length - nanti.length;
    return (
      <>
        {nanti.length > 0
          ? `Ada ${nanti.length} konsultasi terjadwal ke depan.`
          : "Belum ada konsultasi terjadwal ke depan."}
        {lewat > 0 &&
          ` ${lewat} sesi yang sudah lewat menunggu ditandai di Dashboard.`}
      </>
    );
  }

  if (nanti.length === 0) {
    return "Belum ada konsultasi terjadwal. Pilih jam kosong di jadwal dosen untuk mulai.";
  }
  const { slot, lecturer } = nanti[0];
  return (
    <>
      Ada {nanti.length} konsultasi terjadwal. Yang terdekat{" "}
      <b>
        {sebutTanggal(slot.start_at, sekarang)} pukul{" "}
        {formatJakartaTime(slot.start_at)}
      </b>{" "}
      bersama {lecturer?.full_name}.
    </>
  );
}

interface KosongProps {
  judul: string;
  peran: "student" | "lecturer";
  halaman: number;
  onAwal: () => void;
}

function Kosong({ judul, peran, halaman, onAwal }: KosongProps) {
  if (halaman > 1) {
    return (
      <KosongBuku
        judul="Halaman ini kosong"
        aksi={
          <button type="button" className="f-tautan" onClick={onAwal}>
            Kembali ke halaman pertama
          </button>
        }
      >
        Tidak ada konsultasi di halaman {halaman}.
      </KosongBuku>
    );
  }
  if (peran === "lecturer") {
    return <KosongBuku judul={judul}>Halaman ini masih kosong.</KosongBuku>;
  }
  return (
    <KosongBuku
      judul={judul}
      aksi={
        <Link className="f-tautan" href="/dosen">
          Cari jam kosong dosen
        </Link>
      }
    >
      Halaman ini masih kosong di bukumu.
    </KosongBuku>
  );
}
