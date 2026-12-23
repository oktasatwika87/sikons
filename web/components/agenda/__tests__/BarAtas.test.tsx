import { render, screen, within } from "@testing-library/react";
import { setupServer } from "msw/node";
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { BarAtas } from "@/components/agenda/BarAtas";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { anonymousHandlers, sessionHandlers } from "@/lib/msw/session";

const server = setupServer();
let pathname = "/dosen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => pathname,
}));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("BarAtas untuk pengunjung yang belum masuk", () => {
  it("ada tautan Masuk, dan Daftar yang tampil sebagai tombol", async () => {
    server.use(...anonymousHandlers());

    render(
      <AuthProvider>
        <BarAtas />
      </AuthProvider>
    );

    const daftar = await screen.findByRole("link", { name: "Daftar" });
    expect(daftar).toHaveAttribute("href", "/register");
    expect(daftar).toHaveClass("f-btn", "tombol-kecil");

    const masuk = screen.getByRole("link", { name: "Masuk" });
    expect(masuk).toHaveAttribute("href", "/login");
    expect(masuk).not.toHaveClass("f-btn");
  });
});

describe("BarAtas: menu sesuai peran", () => {
  it.each([
    ["student", "/dosen", ["Cari dosen", "Konsultasi"], "Cari dosen"],
    // Jadwal satu dosen masih bagian dari Cari dosen.
    ["student", "/dosen/dosen-1", ["Cari dosen", "Konsultasi"], "Cari dosen"],
    [
      "lecturer",
      "/ketersediaan",
      ["Dashboard", "Ketersediaan", "Konsultasi"],
      "Ketersediaan",
    ],
    ["lecturer", "/akun", ["Dashboard", "Ketersediaan", "Konsultasi"], null],
  ] as const)("%s di %s", async (role, alamat, isi, aktif) => {
    pathname = alamat;
    server.use(
      ...sessionHandlers({
        user: {
          id: "u1",
          email: "uji@example.com",
          full_name: "Pengguna Uji",
          role,
          is_active: true,
          created_at: "2026-09-01T00:00:00Z",
        },
      })
    );
    render(
      <AuthProvider>
        <BarAtas />
      </AuthProvider>
    );

    const menu = await screen.findByRole("navigation", { name: "Menu utama" });
    const tautan = within(menu).getAllByRole("link");
    expect(tautan.map((t) => t.textContent)).toEqual(isi);
    const terbuka = tautan.filter((t) => t.getAttribute("aria-current") === "page");
    expect(terbuka.map((t) => t.textContent)).toEqual(aktif ? [aktif] : []);
  });
});

// Tanpa cn(), dua kelas yang bentrok sama-sama terpasang dan urutan di CSS
// yang menentukan pemenangnya.
describe("TautanTombol", () => {
  it("kelas tambahan menggantikan kelas dasar yang bentrok", () => {
    render(
      <TautanTombol href="/dosen" className="flex gap-4">
        Cari dosen
      </TautanTombol>
    );

    const tautan = screen.getByRole("link", { name: "Cari dosen" });
    expect(tautan).toHaveClass("f-btn", "flex", "gap-4");
    expect(tautan).not.toHaveClass("inline-flex");
    expect(tautan).not.toHaveClass("gap-2");
  });
});
