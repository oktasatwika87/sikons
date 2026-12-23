import { expect, test, type Page } from "@playwright/test";
import { daftarLaluMasuk } from "./bantuan";

/**
 * Dua mahasiswa membuka jam yang sama, lalu dua-duanya mengirim. Cuma yang
 * pertama yang dapat. Yang diuji di sini apa yang dilihat mahasiswa kedua,
 * rebutan yang benar-benar bersamaan sudah dites di internal/booking.
 */

const DOSEN = "Dr. Budi Santoso";

/**
 * Buka jadwal Budi di minggu depan. Minggu ini tidak dipakai karena jamnya bisa
 * habis, atau keburu kurang dari 60 menit lagi waktu test-nya jalan.
 */
async function bukaMingguDepan(page: Page) {
  await page.getByRole("link", { name: `Lihat jadwal ${DOSEN}` }).click();
  await page.waitForURL(/\/dosen\/[a-f0-9-]+$/);
  const tab = page.getByRole("tablist", { name: "Pilih minggu" }).getByRole("tab").nth(1);
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
  // Keterangan ini baru ada setelah akunnya dikenali sebagai mahasiswa.
  await expect(page.getByText("Pesananmu", { exact: true })).toBeVisible();
}

/** Pilih jam, isi topik, tapi belum dikirim. */
async function isiLembar(page: Page, jam: string, topik: string) {
  await page.getByRole("button", { name: `${jam}, kosong` }).click();
  const lembar = page.getByRole("dialog");
  await expect(lembar.getByRole("heading", { name: "Pesan konsultasi" })).toBeVisible();
  await lembar.getByLabel("Topik").fill(topik);
  return lembar;
}

test("dua mahasiswa memesan jam yang sama, yang kedua ditolak", async ({ browser }) => {
  const konteksA = await browser.newContext();
  const konteksB = await browser.newContext();
  const a = await konteksA.newPage();
  const b = await konteksB.newPage();

  await daftarLaluMasuk(a, "Mahasiswa Pertama");
  await daftarLaluMasuk(b, "Mahasiswa Kedua");
  await bukaMingguDepan(a);
  await bukaMingguDepan(b);

  const label = await a
    .getByRole("button", { name: /, kosong$/ })
    .first()
    .getAttribute("aria-label");
  const jam = label!.replace(/, kosong$/, "");

  // Dua-duanya sudah membuka lembar sebelum ada yang mengirim.
  const lembarA = await isiLembar(a, jam, "Topik mahasiswa pertama");
  const lembarB = await isiLembar(b, jam, "Topik mahasiswa kedua");

  await lembarA.getByRole("button", { name: "Pesan konsultasi" }).click();
  await expect(
    lembarA.getByRole("heading", { name: "Konsultasi terjadwal" })
  ).toBeVisible();

  const balasan = b.waitForResponse(
    (r) => r.url().endsWith("/api/v1/bookings") && r.request().method() === "POST"
  );
  await lembarB.getByRole("button", { name: "Pesan konsultasi" }).click();
  expect((await balasan).status()).toBe(409);

  await expect(lembarB).toBeHidden();
  await expect(b.getByText("Jam itu baru saja dipesan mahasiswa lain")).toBeVisible();
  await expect(b.getByRole("button", { name: `${jam}, terisi` })).toBeDisabled();

  // Di layar yang pertama jam itu miliknya, dan yang kedua tidak dapat apa-apa.
  await lembarA.getByRole("button", { name: "Tutup", exact: true }).last().click();
  await expect(a.getByRole("button", { name: `${jam}, sudah kamu pesan` })).toBeVisible();
  await b.goto("/konsultasi");
  await expect(b.getByText("Tidak ada konsultasi terjadwal")).toBeVisible();

  await konteksA.close();
  await konteksB.close();
});
