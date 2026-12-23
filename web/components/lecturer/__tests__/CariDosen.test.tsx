/** Mencari dosen dengan URL yang ikut berubah, dan keadaan waktu hasilnya kosong. */
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LecturerList } from "@/components/lecturer/LecturerList";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { anonymousHandlers } from "@/lib/msw/session";
import { alamatSekarang, bukaAlamat } from "@/lib/uji/navigasi";

vi.mock("next/navigation", () => import("@/lib/uji/navigasi"));

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const DOSEN = ["Dr. Budi Santoso", "Siti Rahayu, M.T."];

/** `tahan` dipanggil sebelum membalas pencarian, untuk membuat server lambat. */
function renderDaftar(alamat: string, nama = DOSEN, tahan?: () => Promise<void>) {
  bukaAlamat(alamat);
  server.use(
    ...anonymousHandlers(),
    http.get(`${BASE_URL}/lecturers`, async ({ request }) => {
      const cari = new URL(request.url).searchParams;
      const q = cari.get("q") ?? "";
      if (q) await tahan?.();
      const cocok = nama.filter(
        (n) => n.toLowerCase().includes(q.toLowerCase()) && !cari.get("department")
      );
      const page = Number(cari.get("page") ?? 1);
      return HttpResponse.json({
        lecturers: cocok
          .slice((page - 1) * 20, page * 20)
          .map((full_name) => ({
            id: full_name,
            full_name,
            department: "Teknik Informatika",
            room: "R.301",
            bio: "",
          })),
        page,
        per_page: 20,
        total: cocok.length,
      });
    })
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AuthProvider>
        <LecturerList />
      </AuthProvider>
    </QueryClientProvider>
  );
  return userEvent.setup();
}

describe("LecturerList: mengetik nama", () => {
  it("fokus dan huruf yang diketik tidak hilang selama hasilnya dimuat", async () => {
    let lepas = () => {};
    const ditahan = new Promise<void>((selesai) => (lepas = selesai));
    const user = renderDaftar("/dosen", DOSEN, () => ditahan);
    await screen.findByText("Siti Rahayu, M.T.");

    const isian = screen.getByLabelText("Nama dosen");
    await user.type(isian, "bu");
    await waitFor(() => expect(alamatSekarang()).toBe("/dosen?q=bu"));

    // Hasil "bu" belum datang, tapi pengguna terus mengetik.
    expect(isian).toBeEnabled();
    expect(isian).toHaveFocus();
    await user.keyboard("di");
    expect(isian).toHaveValue("budi");

    lepas();
    await waitFor(() => expect(alamatSekarang()).toBe("/dosen?q=budi"));
    await waitFor(() =>
      expect(screen.queryByText("Siti Rahayu, M.T.")).not.toBeInTheDocument()
    );
    expect(screen.getByText("Dr. Budi Santoso")).toBeInTheDocument();
    expect(isian).toHaveValue("budi");
    expect(isian).toHaveFocus();
  });

  it("isian ikut berubah kalau URL-nya diganti dari luar", async () => {
    renderDaftar("/dosen?q=budi");
    await screen.findByText("Dr. Budi Santoso");
    bukaAlamat("/dosen");
    await waitFor(() => expect(screen.getByLabelText("Nama dosen")).toHaveValue(""));
    expect(await screen.findByText("Siti Rahayu, M.T.")).toBeInTheDocument();
  });
});

describe("LecturerList: hasil kosong", () => {
  it("nama tidak ketemu, lalu pencariannya dihapus", async () => {
    const user = renderDaftar("/dosen?q=joko");
    expect(
      await screen.findByText(/^Tidak ada dosen bernama .joko.$/)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hapus pencarian" }));
    expect(await screen.findByText("Dr. Budi Santoso")).toBeInTheDocument();
    expect(screen.getByLabelText("Nama dosen")).toHaveValue("");
  });

  it("jurusan yang belum punya dosen", async () => {
    renderDaftar("/dosen?department=Teknik+Informatika");
    expect(
      await screen.findByText("Belum ada dosen di jurusan ini")
    ).toBeInTheDocument();
  });

  it("belum ada dosen sama sekali, jadi tidak ada yang perlu dihapus", async () => {
    renderDaftar("/dosen", []);
    expect(await screen.findByText("Belum ada dosen")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Hapus pencarian" })
    ).not.toBeInTheDocument();
  });

  it("nomor halaman melewati halaman terakhir", async () => {
    const user = renderDaftar("/dosen?page=5");
    expect(await screen.findByText("Tidak ada dosen di halaman 5.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Lihat semua dosen" }));
    expect(await screen.findByText("Dr. Budi Santoso")).toBeInTheDocument();
  });
});
