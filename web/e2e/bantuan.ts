/** Langkah yang dipakai lebih dari satu spec. */
import { expect, type Page } from "@playwright/test";

/** Masuk lewat formulir di /login. */
export async function masuk(page: Page, email: string, sandi: string) {
  await page.getByLabel("Email").fill(email);
  // exact, karena tombol mata di sebelahnya berlabel "Tampilkan kata sandi".
  await page.getByLabel("Kata sandi", { exact: true }).fill(sandi);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

/** Masuk lewat tombol akun demo, lalu tunggu halaman pertama perannya. */
export async function masukDemo(page: Page, peran: "Mahasiswa" | "Dosen") {
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(`^${peran}`) }).click();
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.waitForURL(peran === "Dosen" ? /\/dashboard$/ : /\/dosen$/);
}

/** Buat akun mahasiswa baru, lalu masuk dengan akun itu. */
export async function daftarLaluMasuk(page: Page, nama: string) {
  const kode = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `e2e-${kode}@sikons.test`;
  const sandi = "PasswordE2E123!";

  await page.goto("/register");
  await page.getByLabel("Nama lengkap").fill(nama);
  await page.getByLabel("NIM").fill(`E2E${kode.slice(-9)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(sandi);
  await page.getByRole("button", { name: "Buat akun" }).click();
  await page.waitForURL(/\/login\?terdaftar=1$/);

  await masuk(page, email, sandi);
  await page.waitForURL(/\/dosen$/);
  await expect(page.getByRole("link", { name: `Akun ${nama}` })).toBeVisible();
}
