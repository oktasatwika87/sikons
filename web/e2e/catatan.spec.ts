import { expect, test } from "@playwright/test";
import { masukDemo } from "./bantuan";

// Sesi Ani dengan Budi yang sudah lewat tapi belum ditandai di data demo.
const TOPIK = "Bimbingan bab 2";

interface DaftarKonsultasi {
  bookings: { topic: string }[];
}

test("catatan dosen tidak sampai ke mahasiswa", async ({ page }) => {
  const catatan = `Catatan rahasia ${Date.now()}`;

  // 1. Budi menandai selesai sambil menulis catatan.
  await masukDemo(page, "Dosen");
  await page.getByRole("button", { name: /^Tandai selesai: Ani / }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(TOPIK)).toBeVisible();
  await dialog.getByLabel("Catatan konsultasi (opsional)").fill(catatan);
  await dialog.getByRole("button", { name: "Simpan dan tandai selesai" }).click();
  await expect(dialog).toBeHidden();

  // 2. Budi sendiri bisa membacanya.
  await page.goto("/konsultasi?status=completed");
  await expect(page.getByText(catatan)).toBeVisible();

  await page.goto("/akun");
  await page.getByRole("button", { name: "Keluar" }).click();
  await page.waitForURL(/\/login$/);

  // 3. Ani melihat konsultasinya selesai dan diparaf, tanpa catatannya.
  await masukDemo(page, "Mahasiswa");
  const balasan = page.waitForResponse((r) => {
    const url = new URL(r.url());
    return (
      url.pathname === "/api/v1/bookings" &&
      url.searchParams.get("status") === "completed" &&
      url.searchParams.get("per_page") === "20"
    );
  });
  await page.goto("/konsultasi?status=completed");

  const baris = page.locator(".g-baris").filter({ hasText: TOPIK });
  await expect(baris).toBeVisible();
  await expect(baris.getByRole("img", { name: "Diparaf Dr. Budi Santoso" })).toBeVisible();
  await expect(page.getByText(catatan)).toHaveCount(0);

  // Bukan cuma disembunyikan di halaman, server memang tidak mengirimnya.
  const { bookings } = (await (await balasan).json()) as DaftarKonsultasi;
  expect(bookings.map((k) => k.topic)).toContain(TOPIK);
  for (const konsultasi of bookings) {
    expect(konsultasi).not.toHaveProperty("lecturer_note");
  }
});
