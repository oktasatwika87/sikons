import { expect, test } from "@playwright/test";
import { masukDemo } from "./bantuan";

// Konsultasi Ani yang akan datang di data demo.
const TOPIK = "Bimbingan bab 3 skripsi";

test("konsultasi yang dibatalkan pindah ke tab Dibatalkan", async ({ page }) => {
  await masukDemo(page, "Mahasiswa");
  await page.goto("/konsultasi");

  const daftar = page.getByRole("tabpanel");
  await expect(page.getByRole("tab", { name: /^Terjadwal/ })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await expect(daftar.getByText(TOPIK)).toBeVisible();

  // Sesi Ani yang sudah lewat tidak punya tombol ini, jadi cuma ada satu.
  await daftar.getByRole("button", { name: /^Batalkan konsultasi / }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Batalkan konsultasi" }).click();
  await expect(dialog).toBeHidden();
  await expect(daftar.getByText(TOPIK)).toBeHidden();

  await page.getByRole("tab", { name: /^Dibatalkan/ }).click();
  await expect(page).toHaveURL(/\/konsultasi\?status=cancelled$/);
  await expect(daftar.getByText(TOPIK)).toBeVisible();
});
