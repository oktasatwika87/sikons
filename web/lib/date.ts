/**
 * Utilitas tanggal/waktu terpusat: SEMUA tampilan waktu dari backend (RFC3339
 * UTC) di frontend WAJIB lewat file ini.
 *
 * Aturan keras (lihat RINGKASAN-M5C keputusan #7):
 *  - Backend menyimpan semua waktu sebagai `timestamptz` UTC.
 *  - Zona tampilan adalah Asia/Jakarta, TETAP: tidak ikut zona browser.
 *  - `new Date(...).toLocaleString()` itu IKUT zona browser, jadi DILARANG.
 *  - Pustaka: `date-fns` + `date-fns-tz` (konsisten dengan date-fns yang sudah
 *    disebut di brief).
 *
 * Pelajaran dari debugging awal (lihat commit ini):
 *  - `toZonedTime(date, tz)` MENGUBAH internal timestamp Date supaya method
 *    `getDate()`/`getHours()`/dll. mengembalikan wall-time di zona target.
 *  - TAPI `format(date, ...)` dari date-fns SELALU pakai zona LOKAL runtime.
 *    Di jsdom (TZ=UTC) atau macOS dev (TZ=Asia/Makassar) hasilnya beda.
 *  - Solusi: SELALU pakai `formatInTimeZone(date, TIMEZONE, fmt)` untuk
 *    ekstraksi komponen tanggal yang akan ditampilkan: TIDAK ada
 *    `format(zonedDate, ...)`.
 *
 * Batas hari Asia/Jakarta = 17:00 UTC (= 00:00 WIB keesokan harinya).
 * Siapa pun yang menulis tampilan waktu di SIKONS, lewat sini dulu.
 */

import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { id as localeId } from "date-fns/locale";

/** Zona tampilan tetap: single source of truth. */
export const TIMEZONE = "Asia/Jakarta";

/** Hari dalam Bahasa Indonesia (Senin..Minggu) untuk label kolom kalender. */
const ISO_DAY_NAMES_LONG: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

/**
 * Parse input string|Date -> Date UTC. `new Date(rfc3339)` selalu UTC untuk
 * string dengan `Z` atau `±HH:MM`: aman dipakai tanpa Zone.
 */
function parseRFC3339(value: string | Date): Date {
  if (value instanceof Date) return value;
  return new Date(value);
}

/**
 * ISO weekday (Senin=1, Minggu=7) untuk `value`, dihitung di zona Jakarta.
 * Token `i` di date-fns v4 sudah ISO weekday: lihat catatan revisi di
 * header file ini.
 */
function isoWeekdayJakarta(value: string | Date): number {
  return Number(formatInTimeZone(parseRFC3339(value), TIMEZONE, "i"));
}

/**
 * Format tanggal singkat "10 Sep" di zona Asia/Jakarta: untuk header
 * kolom hari di kalender (di bawah label "Senin"). Tidak sertakan tahun
 * karena minggu kalender sudah ditampilkan di header utama.
 */
export function formatJakartaShortDate(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "d MMM", {
    locale: localeId,
  });
}

/**
 * Format jam singkat "HH:mm" di zona Asia/Jakarta: untuk tampilan slot
 * di kalender. Tidak menampilkan zona agar tidak memenuhi UI.
 *
 * Slot 17:00 UTC -> "00:00" (keesokan harinya di WIB).
 */
export function formatJakartaTime(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "HH:mm");
}

/**
 * Format tanggal lengkap "Jumat, 11 September 2026": untuk header minggu
 * kalender. Pakai locale id dari date-fns.
 */
export function formatJakartaLongDate(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "EEEE, d MMMM yyyy", {
    locale: localeId,
  });
}

/**
 * Format tanggal sedang "14 Sep 2026" (hari + bulan singkat + tahun) di
 * zona Asia/Jakarta: untuk label tanggal tunggal aturan ketersediaan
 * dan pengecualian (mis. "berlaku dari 14 Sep 2026").
 *
 * Beda dari `formatJakartaLongDate` (panjang, dengan nama hari) dan dari
 * `formatJakartaShortDate` (tanpa tahun). Sumber bulan singkat sama
 * dengan `formatDateRange`, jadi tidak ada gaya Agustus berbeda antara
 * label tunggal dan rentang.
 */
export function formatJakartaDate(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "d MMM yyyy", {
    locale: localeId,
  });
}

/** Tanggal lengkap tanpa nama hari, "2 September 2026". */
export function formatTanggalPanjang(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "d MMMM yyyy", {
    locale: localeId,
  });
}

/**
 * Nama hari "Senin" .. "Minggu" untuk header kolom kalender.
 * Input adalah Date UTC; output selalu nama hari di zona Asia/Jakarta.
 */
export function jakartaDayName(value: string | Date): string {
  return ISO_DAY_NAMES_LONG[isoWeekdayJakarta(value)];
}

/**
 * Kunci tanggal "YYYY-MM-DD" di zona Asia/Jakarta: dipakai sebagai key
 * map saat mengelompokkan slot per hari.
 *
 * Penting: jangan pakai `value.toISOString().slice(0, 10)`: itu UTC dan
 * bisa salah tanggal di sekitar tengah malam WIB.
 */
export function jakartaDateKey(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "yyyy-MM-dd");
}

/**
 * Cek apakah dua tanggal berada di hari yang SAMA menurut zona Asia/Jakarta.
 *
 * PENTING: Bandingkan dua Instant terhadap kalender WIB, BUKAN komponen
 * tanggal UTC. Ini adalah operasi KONSEP KALENDER, bukan perbandingan epoch.
 *
 * @param a Tanggal pertama (RFC3339 atau Date)
 * @param b Tanggal kedua (RFC3339 atau Date)
 * @returns true kalau keduanya jatuh di tanggal WIB yang sama
 *
 * Contoh:
 * - "2026-09-10T17:00:00Z" (11 Sep 00:00 WIB) dan "2026-09-11T09:00:00Z" (11 Sep 09:00 WIB) -> true
 * - "2026-09-10T16:00:00Z" (10 Sep 23:00 WIB) dan "2026-09-11T01:00:00Z" (11 Sep 08:00 WIB) -> false
 */
export function isSameJakartaDay(a: string | Date, b: string | Date): boolean {
  return jakartaDateKey(a) === jakartaDateKey(b);
}
export function startOfWeekJakarta(reference: string | Date = new Date()): Date {
  // Strategi: bangun wall-time Senin di zona Jakarta sebagai string ISO,
  // lalu konversi ke Date UTC via fromZonedTime. Hasilnya selalu titik
  // waktu 00:00 WIB hari Senin yang dimaksud: tanpa peduli zona lokal.
  const dateKey = jakartaDateKey(reference); // YYYY-MM-DD di Jakarta
  const isoDay = isoWeekdayJakarta(reference); // 1=Senin .. 7=Minggu
  const [year, month, day] = dateKey.split("-").map(Number);
  // Kurangi `isoDay - 1` hari dari `day` (Senin = 0 offset).
  const refUTC = new Date(Date.UTC(year, month - 1, day));
  refUTC.setUTCDate(refUTC.getUTCDate() - (isoDay - 1));
  const mondayWallISO =
    `${refUTC.getUTCFullYear()}-` +
    `${String(refUTC.getUTCMonth() + 1).padStart(2, "0")}-` +
    `${String(refUTC.getUTCDate()).padStart(2, "0")}T00:00:00`;
  return fromZonedTime(mondayWallISO, TIMEZONE);
}

/**
 * Bangun rentang minggu [from, to) di zona Asia/Jakarta.
 * `to` adalah Senin minggu BERIKUTNYA (exclusive) sehingga loop harian
 * `for (let d = from; d < to; d = +1 hari)` berhenti sendiri.
 *
 * Keduanya adalah Date UTC yang merepresentasikan Senin 00:00 WIB.
 */
export function weekRangeJakarta(reference: string | Date = new Date()): {
  from: Date;
  to: Date;
} {
  const monday = startOfWeekJakarta(reference);
  const to = new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { from: monday, to };
}

/**
 * Label minggu kalender: "7 - 13 Sep 2026" (Senin..Minggu bulan sama).
 * Dipakai untuk header kalender.
 */
export function formatWeekRangeLabel(reference: string | Date = new Date()): string {
  const monday = startOfWeekJakarta(reference);
  const sunday = new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000);
  return formatDateRange(monday, sunday);
}

/**
 * Pemisah universal untuk teks rentang: spasi, tanda hubung ASCII, spasi.
 * Dipakai untuk rentang jam, tanggal, dan hari di semua teks yang dilihat
 * pengguna. Tunggal: lihat RINGKASAN-M7B3 keputusan 1c.
 */
export const RANGE_SEPARATOR = " - ";

/**
 * Bangun teks rentang jam "09:00 - 09:30" (atau "HH:mm" di zona Jakarta).
 * Zona tampilan Asia/Jakarta, konsisten dengan formatJakartaTime.
 */
export function formatTimeRange(start: string | Date, end: string | Date): string {
  return `${formatJakartaTime(start)}${RANGE_SEPARATOR}${formatJakartaTime(end)}`;
}

/**
 * Buang detik dari string jam: "HH:MM:SS" -> "HH:MM", "HH:MM" -> "HH:MM".
 * Dipakai `formatWallClockTimeRange` agar tahan terhadap input yang
 * kebetulan membawa detik (mis. nilai `type="time"` yang pernah diset
 * lewat DOM dengan step lebih kecil dari 60). BUKAN untuk menormalkan
 * jam tidak valid: string yang tidak punya bagian jam:menit dilewatkan
 * apa adanya, dan validasi tetap tanggung jawab pemanggil.
 */
function trimWallClockSeconds(value: string): string {
  return value.length >= 5 ? value.slice(0, 5) : value;
}

/**
 * Bangun teks rentang jam "09:00 - 09:30" dari dua string jam "HH:MM"
 * (wall clock, tanpa zona). Dipakai untuk aturan ketersediaan dan
 * pengecualian yang menyimpan `start_time`/`end_time` sebagai string
 * jam saja, bukan Instant RFC3339 seperti `formatTimeRange` di atas.
 *
 * Memakai `RANGE_SEPARATOR` ASCII dan membuang detik kalau ada,
 * konsisten dengan formatter rentang lain di file ini.
 */
export function formatWallClockTimeRange(start: string, end: string): string {
  return `${trimWallClockSeconds(start)}${RANGE_SEPARATOR}${trimWallClockSeconds(end)}`;
}

/**
 * Bangun teks rentang tanggal dalam Bahasa Indonesia, dipisah RANGE_SEPARATOR.
 * Zona tampilan Asia/Jakarta: walau start dan end adalah Instant UTC, hari
 * yang dipakai untuk pengelompokan berasal dari kalender WIB.
 *
 * Bentuk keluaran (semua memakai nama bulan singkat `MMM`):
 *   hari sama                       -> "7 Sep 2026"
 *   bulan sama, tahun sama          -> "7 - 13 Sep 2026"
 *   bulan beda, tahun sama          -> "28 Okt - 3 Nov 2026"
 *   tahun beda                      -> "28 Des 2026 - 3 Jan 2027"
 *
 * Catatan: pembandingan "hari sama" memakai `isSameJakartaDay` sehingga
 * konsisten dengan pengelompokan slot di kalender. Untuk start = end
 * persis di tengah malam WIB, outputnya tunggal tanpa RANGE_SEPARATOR.
 */
export function formatDateRange(
  start: string | Date,
  end: string | Date
): string {
  if (isSameJakartaDay(start, end)) {
    return formatJakartaDate(start);
  }
  const startKey = jakartaDateKey(start);
  const endKey = jakartaDateKey(end);
  const [sy, sm] = startKey.split("-").map(Number);
  const [ey, em] = endKey.split("-").map(Number);

  if (sy === ey && sm === em) {
    const day = formatInTimeZone(parseRFC3339(start), TIMEZONE, "d");
    const rest = formatInTimeZone(parseRFC3339(end), TIMEZONE, "d MMM yyyy", {
      locale: localeId,
    });
    return `${day}${RANGE_SEPARATOR}${rest}`;
  }
  if (sy === ey) {
    const left = formatInTimeZone(parseRFC3339(start), TIMEZONE, "d MMM", {
      locale: localeId,
    });
    const right = formatInTimeZone(parseRFC3339(end), TIMEZONE, "d MMM yyyy", {
      locale: localeId,
    });
    return `${left}${RANGE_SEPARATOR}${right}`;
  }
  const left = formatInTimeZone(parseRFC3339(start), TIMEZONE, "d MMM yyyy", {
    locale: localeId,
  });
  const right = formatInTimeZone(parseRFC3339(end), TIMEZONE, "d MMM yyyy", {
    locale: localeId,
  });
  return `${left}${RANGE_SEPARATOR}${right}`;
}

/**
 * Sama dengan `formatDateRange`, tapi tahunnya dibuang kalau rentangnya ada di
 * tahun berjalan. Dipakai di tempat sempit seperti tab minggu.
 *
 *   "19 - 25 Okt", "26 Okt - 1 Nov", "28 Des 2026 - 3 Jan 2027"
 */
export function formatRentangSingkat(
  awal: string | Date,
  akhir: string | Date,
  sekarang: Date
): string {
  const teks = formatDateRange(awal, akhir);
  const tahunIni = jakartaDateKey(sekarang).slice(0, 4);
  const samaTahun = [awal, akhir].every((t) =>
    jakartaDateKey(t).startsWith(tahunIni)
  );
  return samaTahun ? teks.replace(` ${tahunIni}`, "") : teks;
}

/** Nama hari singkat "Sen" .. "Min" di zona Asia/Jakarta. */
export function namaHariSingkat(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "EEE", {
    locale: localeId,
  });
}

/** Tanggal pendek dengan hari, "Rab 21 Okt", di zona Asia/Jakarta. */
export function formatTanggalSingkat(value: string | Date): string {
  return `${namaHariSingkat(value)} ${formatJakartaShortDate(value)}`;
}

/** "hari ini", "besok", atau "Rab 21 Okt", untuk dipakai di tengah kalimat. */
export function sebutTanggal(value: string | Date, sekarang: Date): string {
  if (isSameJakartaDay(value, sekarang)) return "hari ini";
  const besok = new Date(sekarang.getTime() + 24 * 60 * 60 * 1000);
  if (isSameJakartaDay(value, besok)) return "besok";
  return formatTanggalSingkat(value);
}

/** Tanggal tanpa tahun "Senin, 26 Oktober" di zona Asia/Jakarta. */
export function formatTanggalBulanPanjang(value: string | Date): string {
  return formatInTimeZone(parseRFC3339(value), TIMEZONE, "EEEE, d MMMM", {
    locale: localeId,
  });
}

/**
 * Cek apakah `reference` ada di minggu yang LEBIH AWAL dari minggu ini.
 * Dipakai untuk menonaktifkan tombol "prev" bila minggu sebelumnya seluruhnya
 * sudah lewat dari "hari ini" Asia/Jakarta.
 */
export function isBeforeThisWeekJakarta(reference: string | Date): boolean {
  const thisMonday = startOfWeekJakarta();
  const candidate = startOfWeekJakarta(reference);
  return candidate.getTime() < thisMonday.getTime();
}

/**
 * Kelompokkan daftar slot ke peta per tanggal Asia/Jakarta.
 * Backend mengirim slot dalam UTC: kalau dikelompokkan dengan
 * `slot.start_at.slice(0,10)` kita akan salah satu hari di sekitar
 * tengah malam WIB. Lewat jakartaDateKey() supaya konsisten dengan
 * kalender yang ditampilkan.
 */
export function groupSlotsByJakartaDate<T extends { start_at: string }>(
  slots: T[]
): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const s of slots) {
    const key = jakartaDateKey(s.start_at);
    const list = out.get(key);
    if (list) list.push(s);
    else out.set(key, [s]);
  }
  return out;
}

/**
 * Daftar label hari kolom kalender (Senin..Minggu) untuk minggu `reference`.
 * `date` adalah Date UTC yang merepresentasikan tengah malam WIB hari itu.
 */
export function weekDayHeaders(reference: string | Date = new Date()): {
  key: string;
  label: string;
  date: Date;
}[] {
  const monday = startOfWeekJakarta(reference);
  const out: { key: string; label: string; date: Date }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getTime() + i * 24 * 60 * 60 * 1000);
    out.push({
      key: jakartaDateKey(d),
      label: ISO_DAY_NAMES_LONG[isoWeekdayJakarta(d)],
      date: d,
    });
  }
  return out;
}

/**
 * Daftar hari dalam minggu `reference` sebagai Date UTC (midnight WIB).
 * Dipakai untuk iterasi sel dalam grid kalender (termasuk hari tanpa slot).
 */
export function weekDaysJakarta(reference: string | Date = new Date()): Date[] {
  const monday = startOfWeekJakarta(reference);
  const out: Date[] = [];
  for (let i = 0; i < 7; i++) {
    out.push(new Date(monday.getTime() + i * 24 * 60 * 60 * 1000));
  }
  return out;
}
