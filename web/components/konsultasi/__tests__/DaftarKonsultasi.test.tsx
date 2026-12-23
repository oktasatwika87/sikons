/**
 * Daftar konsultasi mahasiswa: tab dan halamannya ada di URL, jumlah di tab
 * diambil dari total server, dan pembatalan membuang barisnya.
 */
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { DaftarKonsultasi } from "@/components/konsultasi/DaftarKonsultasi";
import { AuthProvider } from "@/lib/auth/AuthContext";
import {
  bookingHandlers,
  resetBookingStore,
  setBookings,
  setCurrentRole,
} from "@/lib/msw/handlers/booking";
import { sessionHandlers } from "@/lib/msw/session";
import { alamatSekarang, bukaAlamat } from "@/lib/uji/navigasi";

vi.mock("next/navigation", () => import("@/lib/uji/navigasi"));

const server = setupServer(...bookingHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetBookingStore();
});
afterAll(() => server.close());

const HARI = 24 * 60 * 60 * 1000;

/** Konsultasi nomor sekian. Yang terjadwal di masa depan, sisanya sudah lewat. */
function konsultasi(nomor: number, status = "confirmed", isi = {}) {
  const arah = status === "confirmed" ? 1 : -1;
  const mulai = Date.now() + arah * (nomor + 1) * HARI;
  return {
    id: `booking-${nomor}`,
    status,
    topic: `Topik ${nomor}`,
    description: "",
    // Handler mengurutkan dari yang paling baru dibuat, jadi nomor kecil dulu.
    created_at: new Date(Date.now() - nomor * 1000).toISOString(),
    slot: {
      id: `slot-${nomor}`,
      start_at: new Date(mulai).toISOString(),
      end_at: new Date(mulai + 30 * 60 * 1000).toISOString(),
    },
    lecturer: { id: "dosen-1", full_name: "Dr. Dosen" },
    ...isi,
  };
}

function renderDaftar(alamat: string, daftar: ReturnType<typeof konsultasi>[]) {
  bukaAlamat(alamat);
  setBookings(daftar);
  server.use(
    ...sessionHandlers({
      user: {
        id: "mhs-1",
        email: "mhs@example.com",
        full_name: "Mahasiswa Uji",
        role: "student",
        is_active: true,
        created_at: new Date().toISOString(),
      },
    })
  );
  // Seperti RequireAuth: daftarnya baru dipasang setelah tahu siapa yang masuk.
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AuthProvider>
        <RequireAuth>
          <DaftarKonsultasi />
        </RequireAuth>
      </AuthProvider>
    </QueryClientProvider>
  );
  return userEvent.setup();
}

const tab = (nama: string) => screen.getByRole("tab", { name: new RegExp(`^${nama}`) });

const banyak = (jumlah: number) =>
  Array.from({ length: jumlah }, (_, i) => konsultasi(i + 1));

describe("DaftarKonsultasi: tab", () => {
  it("jumlah di tiap tab sama dengan total dari server", async () => {
    // 21 lebih dari satu halaman, jadi ketahuan kalau yang dihitung barisnya.
    renderDaftar("/konsultasi", [
      ...banyak(21),
      konsultasi(31, "completed"),
      konsultasi(32, "completed"),
      konsultasi(33, "cancelled"),
    ]);

    await waitFor(() => expect(tab("Terjadwal")).toHaveTextContent("Terjadwal21"));
    await waitFor(() => expect(tab("Selesai")).toHaveTextContent("Selesai2"));
    await waitFor(() => expect(tab("Dibatalkan")).toHaveTextContent("Dibatalkan1"));
    await waitFor(() => expect(tab("Tidak hadir")).toHaveTextContent("Tidak hadir0"));
    await waitFor(() => expect(tab("Semua")).toHaveTextContent("Semua24"));
  });

  it("ganti tab mengganti URL, dan halamannya balik ke satu", async () => {
    const user = renderDaftar("/konsultasi?page=2", [
      ...banyak(21),
      konsultasi(31, "completed"),
    ]);
    expect(await screen.findByText("Topik 21")).toBeInTheDocument();

    await user.click(tab("Selesai"));
    expect(alamatSekarang()).toBe("/konsultasi?status=completed");
    expect(await screen.findByText("Topik 31")).toBeInTheDocument();
    expect(screen.queryByText("Topik 21")).not.toBeInTheDocument();

    // Terjadwal itu tab bawaan, jadi tidak ditulis di URL.
    await user.click(tab("Terjadwal"));
    expect(alamatSekarang()).toBe("/konsultasi");
  });

  it("status asing di URL jatuh ke tab Terjadwal", async () => {
    renderDaftar("/konsultasi?status=ngawur&page=-3", banyak(1));
    expect(await screen.findByText("Topik 1")).toBeInTheDocument();
    expect(tab("Terjadwal")).toHaveAttribute("aria-selected", "true");
  });
});

describe("DaftarKonsultasi: halaman", () => {
  it("tombol halaman berikutnya memuat halaman 2", async () => {
    const user = renderDaftar("/konsultasi", banyak(21));
    expect(await screen.findByText("Topik 20")).toBeInTheDocument();
    expect(screen.queryByText("Topik 21")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Halaman berikutnya" }));

    expect(await screen.findByText("Topik 21")).toBeInTheDocument();
    expect(screen.queryByText("Topik 20")).not.toBeInTheDocument();
    expect(alamatSekarang()).toBe("/konsultasi?page=2");
    expect(screen.getByRole("button", { name: "Halaman berikutnya" })).toBeDisabled();
  });

  it("halaman yang kelewatan menawarkan balik ke halaman pertama", async () => {
    const user = renderDaftar("/konsultasi?page=9", banyak(1));
    expect(await screen.findByText("Halaman ini kosong")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Kembali ke halaman pertama" }));
    expect(await screen.findByText("Topik 1")).toBeInTheDocument();
  });
});

describe("DaftarKonsultasi: pembatalan", () => {
  it("barisnya hilang dari Terjadwal dan pindah ke Dibatalkan", async () => {
    const user = renderDaftar("/konsultasi", banyak(2));
    await screen.findByText("Topik 1");
    const [batalkanPertama] = screen.getAllByRole("button", {
      name: /^Batalkan konsultasi /,
    });
    await user.click(batalkanPertama);
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Batalkan konsultasi" }));

    await waitFor(() => expect(screen.queryByText("Topik 1")).not.toBeInTheDocument());
    expect(screen.getByText("Topik 2")).toBeInTheDocument();
    await waitFor(() => expect(tab("Terjadwal")).toHaveTextContent("Terjadwal1"));
    expect(tab("Dibatalkan")).toHaveTextContent("Dibatalkan1");

    await user.click(tab("Dibatalkan"));
    expect(await screen.findByText("Topik 1")).toBeInTheDocument();
  });
});

describe("DaftarKonsultasi: catatan dosen", () => {
  it.each(["completed", "all"])(
    "tidak tampil untuk mahasiswa walau server keliru mengirimnya (tab %s)",
    async (status) => {
      // Peran dosen membuat handler ikut mengirim lecturer_note.
      setCurrentRole("lecturer");
      renderDaftar(`/konsultasi?status=${status}`, [
        konsultasi(1, "completed", { lecturer_note: "Catatan rahasia" }),
      ]);

      expect(await screen.findByText("Topik 1")).toBeInTheDocument();
      expect(screen.queryByText(/Catatan rahasia/)).not.toBeInTheDocument();
      expect(screen.queryByText("Catatan Anda")).not.toBeInTheDocument();
    }
  );
});
