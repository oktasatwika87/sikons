/**
 * Memotret semua halaman di beberapa lebar layar, sekaligus mencari masalah
 * tata letak yang gampang luput: halaman yang bisa digeser ke samping, tombol
 * yang terlalu kecil untuk jari, dan judul utama yang tidak tepat satu.
 *
 * Pakai: npx tsx e2e/responsive-screenshots.ts
 * Butuh: API dan web sedang jalan, dan `make demo-reset` sudah dijalankan.
 * Hasil: /tmp/sikons-screenshots/
 */
import { chromium, type Page } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const OUTPUT_DIR = "/tmp/sikons-screenshots";
const LEBAR = [390, 768, 1024, 1440];
const LEBAR_HP = 760;
const TARGET_SENTUH = 44;

type Akun = "Mahasiswa" | "Dosen" | null;

interface Halaman {
  nama: string;
  akun: Akun;
  alamat: string;
  /** Langkah tambahan sebelum difoto. */
  siapkan?: (page: Page) => Promise<void>;
}

async function bukaJadwal(page: Page) {
  await page.getByRole("link", { name: /Budi/ }).first().click();
  await page.waitForURL(/\/dosen\/.+/);
  await page.locator(".j-jam").first().waitFor();
}

const HALAMAN: Halaman[] = [
  { nama: "masuk", akun: null, alamat: "/login" },
  { nama: "daftar", akun: null, alamat: "/register" },
  { nama: "cari-dosen", akun: null, alamat: "/dosen" },
  { nama: "tidak-ditemukan", akun: null, alamat: "/alamat-yang-tidak-ada" },
  {
    nama: "jadwal",
    akun: "Mahasiswa",
    alamat: "/dosen",
    siapkan: bukaJadwal,
  },
  {
    nama: "lembar-pesan",
    akun: "Mahasiswa",
    alamat: "/dosen",
    siapkan: async (page) => {
      await bukaJadwal(page);
      await page.locator("button.j-jam:enabled").last().click();
    },
  },
  { nama: "konsultasi", akun: "Mahasiswa", alamat: "/konsultasi?status=all" },
  { nama: "akun", akun: "Mahasiswa", alamat: "/akun" },
  { nama: "dashboard", akun: "Dosen", alamat: "/dashboard" },
  { nama: "ketersediaan", akun: "Dosen", alamat: "/ketersediaan" },
  { nama: "konsultasi-dosen", akun: "Dosen", alamat: "/konsultasi?status=all" },
];

async function masuk(page: Page, akun: Exclude<Akun, null>) {
  await page.goto(`${BASE_URL}/login`);
  await page.getByRole("button", { name: new RegExp(`^${akun}`) }).click();
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.waitForURL(/\/(dosen|dashboard)$/);
}

/** Masalah tata letak di halaman yang sedang terbuka. */
async function periksa(page: Page, lebar: number): Promise<string[]> {
  return page.evaluate(
    ({ hp, target }) => {
      const masalah: string[] = [];
      const meluber = document.documentElement.scrollWidth - innerWidth;
      if (meluber > 0) masalah.push(`bisa digeser ke samping ${meluber}px`);

      const judul = document.querySelectorAll("h1").length;
      if (judul !== 1) masalah.push(`h1 ada ${judul}`);

      if (hp) {
        // Tautan di tengah kalimat memang setinggi barisnya.
        for (const el of document.querySelectorAll<HTMLElement>(
          "button, select, input, nav a"
        )) {
          const { width, height } = el.getBoundingClientRect();
          if (height === 0 || el.closest("[inert]")) continue;
          if (height < target - 0.5 || width < target - 0.5) {
            const nama = el.getAttribute("aria-label") ?? el.textContent;
            masalah.push(
              `terlalu kecil ${Math.round(width)}x${Math.round(height)}: ${nama}`
            );
          }
        }
      }
      return masalah;
    },
    { hp: lebar <= LEBAR_HP, target: TARGET_SENTUH }
  );
}

async function main() {
  const browser = await chromium.launch();
  let jumlahMasalah = 0;

  for (const lebar of LEBAR) {
    for (const akun of [null, "Mahasiswa", "Dosen"] as const) {
      const context = await browser.newContext({
        viewport: { width: lebar, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      if (akun) await masuk(page, akun);

      for (const h of HALAMAN.filter((x) => x.akun === akun)) {
        await page.goto(`${BASE_URL}${h.alamat}`);
        // Halaman dimuat beruntun, jadi batas refresh per IP bisa kena dan
        // aplikasinya menunggu dulu sebelum sesinya pulih.
        if (akun) {
          await page
            .locator('header a[href="/akun"]')
            .waitFor({ timeout: 90_000 });
        }
        await page.waitForLoadState("networkidle");
        await h.siapkan?.(page);
        await page.waitForTimeout(400);
        await page.screenshot({
          path: `${OUTPUT_DIR}/${h.nama}-${lebar}.png`,
          fullPage: h.nama !== "lembar-pesan",
        });
        for (const m of await periksa(page, lebar)) {
          jumlahMasalah++;
          console.log(`${h.nama} ${lebar}: ${m}`);
        }
      }
      await context.close();
    }
  }

  await browser.close();
  console.log(`Selesai, ${jumlahMasalah} masalah. Gambar di ${OUTPUT_DIR}`);
  if (jumlahMasalah > 0) process.exitCode = 1;
}

main();
