/**
 * Hitungan untuk jadwal dosen mingguan. Semua fungsinya murni: waktu sekarang
 * selalu jadi parameter, supaya hasilnya bisa dites tanpa mengakali jam.
 */
import type { Slot } from "@/lib/api/types";
import {
  formatJakartaShortDate,
  formatJakartaTime,
  formatRentangSingkat,
  formatTanggalBulanPanjang,
  isSameJakartaDay,
  jakartaDateKey,
  namaHariSingkat,
  startOfWeekJakarta,
  weekDaysJakarta,
} from "@/lib/date";

const MENIT = 60 * 1000;
const HARI = 24 * 60 * MENIT;

/** Sama dengan SLOT_HORIZON_DAYS di backend. Rentang lebih panjang ditolak. */
const HORIZON_HARI = 30;
/** Sama dengan BOOKING_MIN_LEAD_MINUTES di backend. */
const BATAS_PESAN = 60 * MENIT;

export interface Jam {
  slot: Slot;
  /** Jam mulai "HH:mm" WIB. */
  waktu: string;
  status: "kosong" | "terisi" | "milik";
}

export interface HariJadwal {
  kunci: string;
  nama: string;
  angka: string;
  bulan: string;
  namaPanjang: string;
  hariIni: boolean;
  jam: Jam[];
}

export interface Minggu {
  /** Tanggal Senin, "YYYY-MM-DD". */
  kunci: string;
  label: string;
  hari: HariJadwal[];
  /** Jam mulai yang jadi baris jadwal. null berarti jeda di antara dua sesi. */
  baris: (string | null)[];
  jumlahKosong: number;
}

/** Rentang yang diminta ke server: dari hari ini 00:00 WIB sampai horizon. */
export function rentangHorizon(sekarang: Date): { from: Date; to: Date } {
  const kunci = jakartaDateKey(sekarang);
  const from = weekDaysJakarta(sekarang).find((h) => jakartaDateKey(h) === kunci)!;
  return { from, to: new Date(from.getTime() + HORIZON_HARI * HARI) };
}

export function bisaDipesan(slot: Slot, sekarang: Date): boolean {
  const sisa = new Date(slot.start_at).getTime() - sekarang.getTime();
  return slot.status === "open" && sisa > BATAS_PESAN;
}

/** null kalau jam itu tidak perlu ditampilkan. */
function statusJam(
  slot: Slot,
  sekarang: Date,
  milik: ReadonlySet<string>
): Jam["status"] | null {
  if (new Date(slot.start_at) <= sekarang) return null;
  if (milik.has(slot.id)) return "milik";
  if (slot.status !== "open") return "terisi";
  return bisaDipesan(slot, sekarang) ? "kosong" : null;
}

/**
 * Baris jam satu minggu, diurutkan. Di antara dua baris ada jeda kalau tidak
 * ada satu pun sesi yang mengisi waktu di antaranya, misalnya istirahat siang.
 */
function susunBaris(jam: Jam[]): (string | null)[] {
  // Lama sesi terpanjang untuk tiap jam mulai, dalam menit.
  const lama = new Map<string, number>();
  for (const { slot, waktu } of jam) {
    const durasi = durasiMenit(slot);
    lama.set(waktu, Math.max(lama.get(waktu) ?? 0, durasi));
  }
  const urut = [...lama.keys()].sort();
  return urut.flatMap((waktu, i) => {
    const berikut = urut[i + 1];
    if (!berikut) return [waktu];
    const selesai = keMenit(waktu) + lama.get(waktu)!;
    return selesai < keMenit(berikut) ? [waktu, null] : [waktu];
  });
}

function keMenit(waktu: string): number {
  const [jam, menit] = waktu.split(":").map(Number);
  return jam * 60 + menit;
}

export function durasiMenit(slot: Slot): number {
  const mulai = new Date(slot.start_at).getTime();
  return Math.round((new Date(slot.end_at).getTime() - mulai) / MENIT);
}

/** Susun slot sehorizon jadi daftar minggu, Senin sampai Minggu. */
export function susunMinggu(
  slots: Slot[],
  sekarang: Date,
  milik: ReadonlySet<string>
): Minggu[] {
  const perHari = new Map<string, Jam[]>();
  for (const slot of slots) {
    const status = statusJam(slot, sekarang, milik);
    if (!status) continue;
    const kunci = jakartaDateKey(slot.start_at);
    const jam: Jam = { slot, waktu: formatJakartaTime(slot.start_at), status };
    perHari.set(kunci, [...(perHari.get(kunci) ?? []), jam]);
  }

  const { to } = rentangHorizon(sekarang);
  const minggu: Minggu[] = [];
  for (
    let senin = startOfWeekJakarta(sekarang);
    senin < to;
    senin = new Date(senin.getTime() + 7 * HARI)
  ) {
    const hari = weekDaysJakarta(senin).map((tanggal) => {
      const [angka, bulan] = formatJakartaShortDate(tanggal).split(" ");
      const kunci = jakartaDateKey(tanggal);
      return {
        kunci,
        nama: namaHariSingkat(tanggal),
        angka,
        bulan,
        namaPanjang: formatTanggalBulanPanjang(tanggal),
        hariIni: isSameJakartaDay(tanggal, sekarang),
        jam: perHari.get(kunci) ?? [],
      };
    });
    const semuaJam = hari.flatMap((h) => h.jam);
    minggu.push({
      kunci: hari[0].kunci,
      label: formatRentangSingkat(
        senin,
        new Date(senin.getTime() + 6 * HARI),
        sekarang
      ),
      hari,
      baris: susunBaris(semuaJam),
      jumlahKosong: semuaJam.filter((j) => j.status === "kosong").length,
    });
  }
  return minggu;
}

export interface PotonganKalimat {
  teks: string;
  tebal?: boolean;
}

/** Kalimat di bawah nama dosen, dipotong supaya bagian pentingnya bisa tebal. */
export function kalimatRingkas(minggu: Minggu, pertama: boolean): PotonganKalimat[] {
  if (minggu.baris.length === 0) {
    return [
      {
        teks: pertama
          ? "Tidak ada lagi jam konsultasi di minggu ini."
          : `Dosen belum membuka jam konsultasi di minggu ${minggu.label}.`,
      },
    ];
  }
  if (minggu.jumlahKosong === 0) {
    return [
      {
        teks: pertama
          ? "Semua jam di minggu ini sudah terisi. Coba minggu berikutnya."
          : `Semua jam di minggu ${minggu.label} sudah terisi.`,
      },
    ];
  }
  const hari = minggu.hari.find((h) => h.jam.some((j) => j.status === "kosong"))!;
  const jam = hari.jam.find((j) => j.status === "kosong")!;
  const kapan = hari.hariIni ? "hari ini" : `${hari.nama} ${hari.angka} ${hari.bulan}`;
  return [
    { teks: "Ada " },
    { teks: `${minggu.jumlahKosong} jam kosong`, tebal: true },
    { teks: pertama ? " minggu ini" : ` di minggu ${minggu.label}` },
    { teks: ". Yang paling dekat " },
    { teks: `${kapan} pukul ${jam.waktu}`, tebal: true },
    { teks: "." },
  ];
}

/** "Tidak ada jam di Sel 20, Kam 22 dan Min 25." Kosong kalau semua hari ada. */
export function kalimatLibur(minggu: Minggu): string {
  const libur = minggu.hari
    .filter((h) => h.jam.length === 0)
    .map((h) => `${h.nama} ${h.angka}`);
  if (libur.length === 0) return "";
  const depan = libur.slice(0, -1).join(", ");
  const akhir = libur[libur.length - 1];
  return `Tidak ada jam di ${depan ? `${depan} dan ${akhir}` : akhir}.`;
}
