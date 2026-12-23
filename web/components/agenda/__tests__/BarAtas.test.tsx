import { render, screen } from "@testing-library/react";
import { setupServer } from "msw/node";
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { BarAtas } from "@/components/agenda/BarAtas";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { anonymousHandlers } from "@/lib/msw/session";

const server = setupServer();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dosen",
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
