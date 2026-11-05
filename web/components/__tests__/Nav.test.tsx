import { render, screen } from "@testing-library/react";
import { setupServer } from "msw/node";
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { Nav } from "@/components/Nav";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { anonymousHandlers } from "@/lib/msw/session";

const server = setupServer();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
}));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Tautan Masuk dan Daftar memakai kelas buttonVariants langsung di <Link>.
// Kelas dasarnya (border-transparent, rounded-lg, text-sm) bentrok dengan
// kelas varian dan ukuran. Tanpa cn(), urutan di CSS yang menentukan
// pemenangnya, dan tautan Daftar kehilangan garis tepinya.
describe("Nav untuk pengunjung yang belum masuk", () => {
  it("tautan bergaya tombol tidak membawa kelas yang bentrok", async () => {
    server.use(...anonymousHandlers());

    render(
      <AuthProvider>
        <Nav />
      </AuthProvider>
    );

    const daftar = await screen.findByRole("link", { name: "Daftar" });
    const kelasDaftar = daftar.className.split(" ");
    expect(kelasDaftar).toContain("border-border");
    expect(kelasDaftar).not.toContain("border-transparent");

    for (const nama of ["Masuk", "Daftar"]) {
      const kelas = screen.getByRole("link", { name: nama }).className.split(" ");
      expect(kelas).not.toContain("rounded-lg");
      expect(kelas).not.toContain("text-sm");
    }
  });
});
