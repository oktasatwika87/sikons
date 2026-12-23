import { expect, test, type Page } from "@playwright/test";
import { id as localeId } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";

/**
 * Skenario E2E SIKONS: dua peran dalam satu spec mode serial.
 *
 * Test 1: Mahasiswa:
 *   daftar -> login -> reload halaman (harus tetap login) -> cari dosen
 *   demo dari seed -> pilih slot tersedia -> booking -> verifikasi di
 *   /konsultasi.
 *
 * Test 2: Dosen (akun seed):
 *   login -> booking dari test 1 muncul di /dashboard -> kalau backend
 *   mengizinkan (sesi sudah dimulai) baru coba "Tandai selesai" + isi
 *   catatan. Kalau tidak, cukup verifikasi booking muncul. Tidak
 *   mengakali jam.
 *
 * Di luar itu: tamu di halaman depan diarahkan ke /login, dan keluar lewat
 * tombol tidak meninggalkan ?next= di alamatnya.
 *
 * Aturan ketat (instruksi M7b-1):
 * - Hanya chromium. workers 1, fullyParallel false (di config).
 * - Slot dipilih lewat API (GET /lecturers/{id}/slots) untuk dapat yang
 *   > 60 menit dari sekarang (BOOKING_MIN_LEAD_MINUTES default). UI
 *   tetap yang meng-klik slot, submit, dan menampilkan hasil.
 * - Minggunya dipilih lewat tab, tab pertama adalah minggu berjalan.
 * - data-testid TIDAK dipakai: semua selector pakai getByRole /
 *   getByLabel / getByText.
 */

const API_BASE = "http://localhost:8080/api/v1";
const TIMEZONE = "Asia/Jakarta";

// Kredensial dosen demo: dibaca dari variabel lingkungan.
// Override lewat variabel lingkungan kalau seed berubah.
const DOSEN_EMAIL = process.env.E2E_DOSEN_EMAIL ?? "budi@sikons.test";
const DOSEN_PASSWORD = process.env.E2E_DOSEN_PASSWORD ?? "password123";
// Nama tampil di daftar dosen /dosen dan di bar atas.
const DOSEN_NAME = process.env.E2E_DOSEN_NAME ?? "Dr. Budi Santoso";

// Batas horizon endpoint GET /lecturers/{id}/slots adalah 30 hari
// (s.slotHorizon dari SLOT_HORIZON_DAYS, default 30). Pakai 28 hari supaya
// aman di bawah batas dan tidak kena 422.
const SLOT_HORIZON_DAYS = 28;

/** Masuk lewat formulir di /login. */
async function masuk(page: Page, email: string, sandi: string) {
  await page.getByLabel("Email").fill(email);
  // exact, karena tombol mata di sebelahnya berlabel "Tampilkan kata sandi".
  await page.getByLabel("Kata sandi", { exact: true }).fill(sandi);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

test("tamu di halaman depan diarahkan ke /login", async ({ page }) => {
  await page.goto("/");
  await page.waitForURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();

  // Pengaturan reducedMotion di playwright.config.ts benar-benar sampai ke
  // halaman. Kalau tidak, test lain jadi bergantung pada lamanya animasi.
  const dikurangi = await page.evaluate(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  expect(dikurangi).toBe(true);
});

test("keluar lewat tombol tidak membawa ?next=", async ({ page }) => {
  await page.goto("/login");
  await masuk(page, DOSEN_EMAIL, DOSEN_PASSWORD);
  await page.waitForURL(/\/dashboard$/);

  await page.getByRole("link", { name: `Akun ${DOSEN_NAME}` }).click();
  await page.waitForURL(/\/akun$/);
  await page.getByRole("button", { name: "Keluar" }).click();

  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test.describe.serial("alur konsultasi E2E", () => {
  // State bersama yang dipakai test 2.
  const state: {
    studentEmail?: string;
    studentFullName?: string;
    studentNIM?: string;
    bookingTopic?: string;
  } = {};

  test("mahasiswa: daftar, login persisten, booking slot, muncul di /konsultasi", async ({
    page,
    request,
  }) => {
    // 1. Daftar dengan email unik per run.
    const runId = `${Date.now()}-${Math.floor(Math.random() * 100_000)}`;
    state.studentEmail = `e2e-${runId}@sikons.test`;
    state.studentFullName = `Mahasiswa E2E ${runId}`;
    state.studentNIM = `E2E${runId.slice(-8)}`;
    state.bookingTopic = `Konsultasi E2E ${runId}`;
    const password = "PasswordE2E123!";

    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Daftar" })).toBeVisible();
    await page.getByLabel("Nama lengkap").fill(state.studentFullName);
    await page.getByLabel("NIM").fill(state.studentNIM);
    await page.getByLabel("Email").fill(state.studentEmail);
    await page.getByLabel("Kata sandi", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Buat akun" }).click();

    // Register -> redirect ke /login?terdaftar=1 (TIDAK auto-login).
    await page.waitForURL(/\/login\?terdaftar=1$/);
    await expect(
      page.getByText("Pendaftaran berhasil. Silakan masuk dengan akun barumu.")
    ).toBeVisible();

    // 2. Login dengan akun yang baru dibuat.
    await masuk(page, state.studentEmail, password);
    // "/" langsung mengarahkan mahasiswa ke /dosen.
    await page.waitForURL(/\/dosen$/);

    // 3. Reload halaman: harus TETAP login. Ini yang dites mutation
    //    kalau POST /auth/refresh dihapus dari bootstrap sesi.
    //    JANGAN pakai page.waitForURL(/\/dosen/): URL-nya sudah cocok
    //    sebelum reload. Yang kita tunggu adalah konfirmasi bahwa
    //    bootstrap sesi SELESAI: bar atas menampilkan nama user, yang
    //    hanya muncul kalau auth.status === "authenticated". Tanpa ini,
    //    klik jam di langkah 7 bisa kena 401 karena access token belum
    //    tersedia di memory.
    await page.reload();
    await expect(
      page.getByRole("link", { name: `Akun ${state.studentFullName}` })
    ).toBeVisible({ timeout: 10_000 });

    // 4. Cari dosen demo dari seed di /dosen. Halaman saat ini adalah
    //    /dosen. Pakai kolom pencarian supaya
    //    tidak bergantung pada pagination dari entri "Dosen Test"
    //    yang dibuat test lain sebelumnya.
    const searchInput = page.getByLabel("Nama dosen");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Budi");
    // Debounce input 350ms + fetch list dengan filter.
    const dosenLink = page.getByRole("link", { name: `Lihat jadwal ${DOSEN_NAME}` });
    await dosenLink.waitFor({ state: "visible", timeout: 10_000 });
    await dosenLink.click();
    await page.waitForURL(/\/dosen\/[a-f0-9-]+/);

    // Ambil lecturerId dari URL untuk query API.
    const url = new URL(page.url());
    const lecturerId = url.pathname.split("/").pop()!;

    // 5. Cari slot valid lewat API publik (start_at > now + 60 menit,
    //    status open). Tampilan UI dipakai untuk klik & submit.
    const horizon = new Date(Date.now() + SLOT_HORIZON_DAYS * 24 * 60 * 60 * 1000);
    const apiResp = await request.get(
      `${API_BASE}/lecturers/${lecturerId}/slots?from=${encodeURIComponent(
        new Date().toISOString()
      )}&to=${encodeURIComponent(horizon.toISOString())}`
    );
    expect(apiResp.ok(), `API slots status ${apiResp.status()}`).toBeTruthy();
    const body = (await apiResp.json()) as {
      slots: Array<{ id: string; start_at: string; end_at: string; status: string }>;
    };
    const minLeadMs = Date.now() + 60 * 60 * 1000;
    const validSlot = body.slots.find(
      (s) => s.status === "open" && new Date(s.start_at).getTime() > minLeadMs
    );
    if (!validSlot) {
      throw new Error(
        `tidak ada slot open > 60 menit dalam ${SLOT_HORIZON_DAYS} hari ke depan. ` +
          `Pastikan sudah menjalankan 'make seed' dan 'make generate-slots'.`
      );
    }

    // 6. Buka tab minggu yang memuat slot itu.
    const slotStart = new Date(validSlot.start_at);
    const mingguKe = weekIndexJakarta(slotStart) - weekIndexJakarta(new Date());
    const tabMinggu = page
      .getByRole("tablist", { name: "Pilih minggu" })
      .getByRole("tab")
      .nth(mingguKe);
    await tabMinggu.click();
    await expect(tabMinggu).toHaveAttribute("aria-selected", "true");

    // 7. Klik jam yang sesuai. Labelnya menyebut hari, tanggal, dan jam WIB,
    //    misal "Senin, 26 Oktober pukul 09:00, kosong".
    const kapan = formatInTimeZone(slotStart, TIMEZONE, "EEEE, d MMMM 'pukul' HH:mm", {
      locale: localeId,
    });
    await page.getByRole("button", { name: `${kapan}, kosong` }).click();

    // 8. Lembar booking muncul. Isi topik, submit.
    const lembar = page.getByRole("dialog");
    await expect(
      lembar.getByRole("heading", { name: "Pesan konsultasi" })
    ).toBeVisible();
    await lembar.getByLabel("Topik").fill(state.bookingTopic);
    await lembar.getByRole("button", { name: "Pesan konsultasi" }).click();

    // Booking sukses: judul lembarnya berganti, lalu lembarnya ditutup.
    await expect(
      lembar.getByRole("heading", { name: "Konsultasi terjadwal" })
    ).toBeVisible({ timeout: 15_000 });
    await lembar.getByRole("button", { name: "Tutup", exact: true }).last().click();
    await expect(lembar).toBeHidden();
    await expect(
      page.getByRole("button", { name: `${kapan}, sudah kamu pesan` })
    ).toBeVisible();

    // 9. Buka /konsultasi, verifikasi booking ada di tab Terjadwal.
    await page.goto("/konsultasi");
    await expect(page.getByRole("heading", { name: "Konsultasi", level: 1 })).toBeVisible();
    await expect(page.getByRole("tab", { name: /^Terjadwal/ })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    // Mahasiswanya baru, jadi isi daftarnya cuma booking ini.
    const daftar = page.getByRole("tabpanel");
    await expect(daftar.getByText(state.bookingTopic)).toBeVisible({ timeout: 10_000 });
    await expect(daftar.getByText("Terjadwal", { exact: true })).toBeVisible();
  });

  test("dosen: login, booking mahasiswa muncul di dashboard, dan (kalau sesi sudah mulai) tandai selesai + isi catatan", async ({
    page,
  }) => {
    // 1. Login sebagai dosen demo.
    await page.goto("/login");
    await masuk(page, DOSEN_EMAIL, DOSEN_PASSWORD);
    await page.waitForURL(/\/dashboard$/);
    // Judul besarnya tanggal hari ini, jadi yang dicek bagian di bawahnya.
    await expect(page.getByRole("heading", { name: "Hari ini" })).toBeVisible();

    // 2. Verifikasi booking dari test sebelumnya muncul.
    const topicText = page.getByText(state.bookingTopic!).first();
    await expect(topicText, "booking mahasiswa harus muncul di dashboard").toBeVisible({
      timeout: 10_000,
    });

    // 3. Kalau ada tombol "Tandai selesai" (artinya sesi sudah dimulai),
    //    buka dialog, isi catatan, simpan. Kalau tidak ada, jangan apa-apa
    //   : cukup verifikasi booking muncul (sesuai instruksi: jangan
    //    mengakali jam).
    const completeButton = page
      .getByRole("button", { name: /^Tandai selesai: / })
      .first();
    const completeVisible = await completeButton.isVisible().catch(() => false);
    if (!completeVisible) {
      test.info().annotations.push({
        type: "skip-complete",
        description:
          "Sesi belum dimulai (tombol Tandai selesai tidak ada). " +
          "Cukup verifikasi booking muncul: backend tidak mengizinkan complete sebelum jam sesi.",
      });
      return;
    }

    await completeButton.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Tandai sesi selesai" })).toBeVisible();
    const catatan = `Catatan E2E otomatis untuk ${state.bookingTopic}`;
    await dialog.getByLabel("Catatan konsultasi (opsional)").fill(catatan);
    await dialog.getByRole("button", { name: "Simpan dan tandai selesai" }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
  });
});

// ------------------------------------------------------------------ helper

/**
 * Indeks minggu ISO untuk tanggal tertentu di zona Asia/Jakarta.
 * Senin = awal minggu. Dipakai untuk menghitung tab minggu ke berapa yang
 * memuat hari slot.
 */
function weekIndexJakarta(date: Date): number {
  // Hari ISO (1=Senin, 7=Minggu) di zona Jakarta.
  const isoDay = parseInt(formatInTimeZone(date, TIMEZONE, "i"), 10);
  // Tanggal YYYY-MM-DD di zona Jakarta.
  const dateKey = formatInTimeZone(date, TIMEZONE, "yyyy-MM-dd");
  const [y, m, d] = dateKey.split("-").map(Number);
  // Hitung hari sejak epoch (UTC midnight): cukup untuk indeks minggu.
  const utcMillis = Date.UTC(y, m - 1, d);
  const daysSinceEpoch = Math.floor(utcMillis / (24 * 60 * 60 * 1000));
  return Math.floor((daysSinceEpoch - (isoDay - 1)) / 7);
}
