import { describe, expect, it } from "vitest";
import type { Slot } from "@/lib/api/types";
import {
  bisaDipesan,
  kalimatLibur,
  kalimatRingkas,
  rentangHorizon,
  susunMinggu,
  type Minggu,
} from "@/lib/jadwal";

// Rabu, 2 Desember 2026 pukul 10:00 WIB.
const SEKARANG = new Date("2026-12-02T10:00:00+07:00");

/** Slot mulai dari jam WIB, misal slot("2026-12-03 09:00"). Id-nya sama. */
function slot(mulai: string, { menit = 30, status = "open" } = {}): Slot {
  const start = new Date(`${mulai.replace(" ", "T")}:00+07:00`);
  return {
    id: mulai,
    start_at: start.toISOString(),
    end_at: new Date(start.getTime() + menit * 60_000).toISOString(),
    status,
  };
}

function susun(slots: Slot[], sekarang = SEKARANG, milik: string[] = []): Minggu[] {
  return susunMinggu(slots, sekarang, new Set(milik));
}

/** Jam yang tampil di minggu itu, misal ["2026-12-03 09:00 kosong"]. */
function jamTampil(minggu: Minggu): string[] {
  return minggu.hari.flatMap((h) =>
    h.jam.map((j) => `${h.kunci} ${j.waktu} ${j.status}`)
  );
}

const ringkas = (minggu: Minggu, pertama: boolean) =>
  kalimatRingkas(minggu, pertama)
    .map((p) => p.teks)
    .join("");

describe("bisaDipesan", () => {
  const jam = slot("2026-12-02 11:00");
  const sebelum = (ms: number) => new Date(new Date(jam.start_at).getTime() - ms);

  it("tepat 60 menit sebelum mulai sudah ditutup", () => {
    expect(bisaDipesan(jam, sebelum(60 * 60_000))).toBe(false);
    expect(bisaDipesan(jam, sebelum(60 * 60_000 + 1))).toBe(true);
  });

  it("jam yang tidak open tidak bisa dipesan walau masih jauh", () => {
    expect(bisaDipesan(slot("2026-12-20 09:00", { status: "booked" }), SEKARANG)).toBe(
      false
    );
  });
});

describe("rentangHorizon", () => {
  it("mulai dari hari ini 00:00 WIB, bukan 00:00 UTC", () => {
    // 17:30 UTC tanggal 2 sudah 00:30 WIB tanggal 3.
    const { from, to } = rentangHorizon(new Date("2026-12-02T17:30:00Z"));
    expect(from.toISOString()).toBe("2026-12-02T17:00:00.000Z");
    expect(to.toISOString()).toBe("2027-01-01T17:00:00.000Z");
  });
});

describe("susunMinggu: daftar minggu", () => {
  it("dari minggu berjalan sampai minggu yang memuat akhir horizon", () => {
    const minggu = susun([]);
    expect(minggu.map((m) => m.label)).toEqual([
      "30 Nov - 6 Des",
      "7 - 13 Des",
      "14 - 20 Des",
      "21 - 27 Des",
      "28 Des 2026 - 3 Jan 2027",
    ]);
    expect(minggu.every((m) => m.hari.length === 7)).toBe(true);
  });

  it("minggu yang baru mulai di ujung horizon tidak ikut", () => {
    // Sabtu 5 Des + 30 hari = Senin 4 Jan 00:00, dan itu sudah di luar rentang.
    const minggu = susun([], new Date("2026-12-05T10:00:00+07:00"));
    expect(minggu[minggu.length - 1].kunci).toBe("2026-12-28");
  });

  it("hari ini ikut kalender WIB waktu di UTC masih kemarin", () => {
    // Minggu 6 Des 17:30 UTC sudah Senin 7 Des 00:30 WIB, jadi minggunya juga
    // sudah berganti.
    const minggu = susun([], new Date("2026-12-06T17:30:00Z"));
    const hariIni = minggu.flatMap((m) => m.hari).filter((h) => h.hariIni);
    expect(hariIni.map((h) => h.kunci)).toEqual(["2026-12-07"]);
    expect(minggu[0].kunci).toBe("2026-12-07");
  });
});

describe("susunMinggu: jam yang tampil", () => {
  it("jam yang lewat atau kurang dari 60 menit lagi tidak tampil", () => {
    const [ini] = susun([
      slot("2026-12-02 09:00"),
      slot("2026-12-02 10:00"),
      slot("2026-12-02 10:30"),
      slot("2026-12-02 11:00"),
      slot("2026-12-02 11:30"),
    ]);
    expect(jamTampil(ini)).toEqual(["2026-12-02 11:30 kosong"]);
    expect(ini.jumlahKosong).toBe(1);
  });

  it("jam terisi dan milik sendiri tetap tampil sampai mulai", () => {
    const [ini] = susun(
      [
        slot("2026-12-02 09:30", { status: "booked" }),
        slot("2026-12-02 10:30", { status: "booked" }),
        slot("2026-12-02 10:45", { status: "booked" }),
        slot("2026-12-03 09:00", { status: "booked" }),
      ],
      SEKARANG,
      ["2026-12-02 09:30", "2026-12-02 10:45"]
    );
    expect(jamTampil(ini)).toEqual([
      "2026-12-02 10:30 terisi",
      "2026-12-02 10:45 milik",
      "2026-12-03 09:00 terisi",
    ]);
    expect(ini.jumlahKosong).toBe(0);
  });

  it("jam masuk ke hari dan minggunya menurut WIB", () => {
    // 00:00 WIB hari Senin, di UTC masih hari Minggu.
    const [ini, depan] = susun([slot("2026-12-07 00:00")]);
    expect(jamTampil(ini)).toEqual([]);
    expect(jamTampil(depan)).toEqual(["2026-12-07 00:00 kosong"]);
  });
});

describe("susunMinggu: baris jeda", () => {
  it("istirahat siang di antara sesi 30 menit jadi satu jeda", () => {
    const [ini] = susun([
      slot("2026-12-03 13:00"),
      slot("2026-12-03 11:00"),
      slot("2026-12-03 11:30"),
    ]);
    expect(ini.baris).toEqual(["11:00", "11:30", null, "13:00"]);
  });

  it("sesi 60 menit yang beruntun tidak diberi jeda", () => {
    const [ini] = susun([
      slot("2026-12-03 09:00", { menit: 60 }),
      slot("2026-12-03 10:00", { menit: 60 }),
      slot("2026-12-03 11:00", { menit: 60 }),
    ]);
    expect(ini.baris).toEqual(["09:00", "10:00", "11:00"]);
  });

  it("celah satu hari yang ditutup sesi panjang di hari lain bukan jeda", () => {
    const [ini] = susun([
      slot("2026-12-03 09:00", { menit: 60 }),
      slot("2026-12-04 09:00"),
      slot("2026-12-04 10:00"),
    ]);
    expect(ini.baris).toEqual(["09:00", "10:00"]);
  });
});

describe("kalimatRingkas", () => {
  it("ada jam kosong: jumlahnya dan yang paling dekat", () => {
    const [ini, depan] = susun([
      slot("2026-12-03 09:00", { status: "booked" }),
      slot("2026-12-03 09:30"),
      slot("2026-12-04 09:00"),
      slot("2026-12-08 13:00"),
    ]);
    expect(ringkas(ini, true)).toBe(
      "Ada 2 jam kosong minggu ini. Yang paling dekat Kam 3 Des pukul 09:30."
    );
    expect(ringkas(depan, false)).toBe(
      "Ada 1 jam kosong di minggu 7 - 13 Des. Yang paling dekat Sel 8 Des pukul 13:00."
    );
    expect(
      kalimatRingkas(ini, true)
        .filter((p) => p.tebal)
        .map((p) => p.teks)
    ).toEqual(["2 jam kosong", "Kam 3 Des pukul 09:30"]);
  });

  it("jam yang paling dekat masih hari ini", () => {
    const [ini] = susun([slot("2026-12-02 13:00")]);
    expect(ringkas(ini, true)).toBe(
      "Ada 1 jam kosong minggu ini. Yang paling dekat hari ini pukul 13:00."
    );
  });

  it("semua jam terisi", () => {
    const [ini, depan] = susun([
      slot("2026-12-03 09:00", { status: "booked" }),
      slot("2026-12-08 09:00", { status: "booked" }),
    ]);
    expect(ringkas(ini, true)).toBe(
      "Semua jam di minggu ini sudah terisi. Coba minggu berikutnya."
    );
    expect(ringkas(depan, false)).toBe("Semua jam di minggu 7 - 13 Des sudah terisi.");
  });

  it("tidak ada jam sama sekali", () => {
    const [ini, depan] = susun([]);
    expect(ringkas(ini, true)).toBe("Tidak ada lagi jam konsultasi di minggu ini.");
    expect(ringkas(depan, false)).toBe(
      "Dosen belum membuka jam konsultasi di minggu 7 - 13 Des."
    );
  });
});

describe("kalimatLibur", () => {
  /** Minggu depan, dengan jam cuma di tanggal yang disebut. */
  const mingguDepan = (...tanggal: number[]) =>
    susun(tanggal.map((t) => slot(`2026-12-${String(t).padStart(2, "0")} 09:00`)))[1];

  it('pakai "dan" sebelum hari terakhir', () => {
    expect(kalimatLibur(mingguDepan(7, 9, 11, 12))).toBe(
      "Tidak ada jam di Sel 8, Kam 10 dan Min 13."
    );
    expect(kalimatLibur(mingguDepan(7, 8, 9, 10, 11))).toBe(
      "Tidak ada jam di Sab 12 dan Min 13."
    );
  });

  it("satu hari saja, dan tidak ada sama sekali", () => {
    expect(kalimatLibur(mingguDepan(7, 8, 9, 10, 11, 12))).toBe(
      "Tidak ada jam di Min 13."
    );
    expect(kalimatLibur(mingguDepan(7, 8, 9, 10, 11, 12, 13))).toBe("");
  });
});
