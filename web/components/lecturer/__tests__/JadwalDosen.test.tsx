/**
 * Test jadwal dosen mingguan:
 *  - minggu paling awal adalah minggu berjalan, bisa maju lalu balik lagi,
 *  - request slot dimulai dari hari ini 00:00 WIB,
 *  - 409 SLOT_ALREADY_BOOKED dari POST /bookings menutup lembar dan memunculkan
 *    spanduk di halaman,
 *  - lembar yang dibuka lagi mulai dari kosong dengan kunci idempotensi baru.
 *
 * Tanggalnya dipatok, jadi hasilnya sama hari apa pun test dijalankan.
 */
import { describe, expect, it, beforeAll, beforeEach, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { JadwalDosen } from "@/components/lecturer/JadwalDosen";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { sessionHandlers } from "@/lib/msw/session";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();

// Rabu, 2 Desember 2026 pukul 10:00 WIB.
const SEKARANG = new Date("2026-12-02T03:00:00Z");

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: SEKARANG });
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => server.close());

function buatSlot(id: string, mulai: string) {
  const start = new Date(mulai);
  return {
    id,
    start_at: start.toISOString(),
    end_at: new Date(start.getTime() + 30 * 60 * 1000).toISOString(),
    status: "open" as const,
  };
}

const SLOT = [
  buatSlot("sudah-lewat", "2026-12-02T08:00:00+07:00"),
  buatSlot("minggu-ini", "2026-12-03T09:00:00+07:00"),
  buatSlot("minggu-depan", "2026-12-07T09:00:00+07:00"),
];
const JAM_MINGGU_INI = "Kamis, 3 Desember pukul 09:00, kosong";
const JAM_MINGGU_DEPAN = "Senin, 7 Desember pukul 09:00, kosong";

/** Render halaman sebagai mahasiswa. Hasilnya daftar request slot. */
function renderJadwal(): URL[] {
  const requestSlot: URL[] = [];
  server.use(
    ...sessionHandlers({
      user: {
        id: "user-1",
        email: "mhs@example.com",
        full_name: "Mahasiswa Uji",
        role: "student",
        is_active: true,
        created_at: SEKARANG.toISOString(),
      },
    }),
    http.get(`${BASE_URL}/lecturers/:id`, () =>
      HttpResponse.json({
        id: "lecturer-1",
        full_name: "Dr. Dosen",
        department: "Teknik Informatika",
        room: "R.301",
        bio: "Dosen pilihan",
      })
    ),
    http.get(`${BASE_URL}/lecturers/:id/slots`, ({ request }) => {
      const url = new URL(request.url);
      requestSlot.push(url);
      return HttpResponse.json({
        lecturer_id: "lecturer-1",
        from: url.searchParams.get("from"),
        to: url.searchParams.get("to"),
        slots: SLOT,
      });
    }),
    http.get(`${BASE_URL}/bookings`, () =>
      HttpResponse.json({ bookings: [], page: 1, per_page: 100, total: 0 })
    )
  );

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <JadwalDosen lecturerId="lecturer-1" />
      </AuthProvider>
    </QueryClientProvider>
  );
  return requestSlot;
}

describe("JadwalDosen: pindah minggu", () => {
  it("mulai dari minggu berjalan, tanpa minggu lalu, dan bisa balik setelah maju", async () => {
    const requestSlot = renderJadwal();
    const user = userEvent.setup();

    await screen.findByRole("heading", { name: "Dr. Dosen" });
    const tab = await screen.findAllByRole("tab");
    expect(requestSlot[0].searchParams.get("from")).toBe("2026-12-01T17:00:00.000Z");

    // Tab pertama adalah minggu yang memuat hari ini.
    expect(tab[0]).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByRole("group", { name: /^Rabu, 2 Desember, hari ini/ })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: JAM_MINGGU_INI })).toBeEnabled();
    // Jam yang sudah lewat tidak ditawarkan.
    expect(
      screen.queryByRole("button", { name: /^Rabu, 2 Desember/ })
    ).not.toBeInTheDocument();

    await user.click(tab[1]);
    expect(await screen.findByRole("button", { name: JAM_MINGGU_DEPAN })).toBeEnabled();
    expect(tab[1]).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("button", { name: JAM_MINGGU_INI })).not.toBeInTheDocument();

    await user.click(tab[0]);
    expect(await screen.findByRole("button", { name: JAM_MINGGU_INI })).toBeEnabled();
    expect(tab[0]).toHaveAttribute("aria-selected", "true");
  });
});

describe("JadwalDosen: SLOT_ALREADY_BOOKED", () => {
  it("409 dari POST /bookings menutup lembar dan memunculkan spanduk", async () => {
    renderJadwal();
    server.use(
      http.post(`${BASE_URL}/bookings`, () =>
        HttpResponse.json(
          {
            error: {
              code: "SLOT_ALREADY_BOOKED",
              message: "Jam ini sudah dipesan mahasiswa lain",
            },
          },
          { status: 409 }
        )
      )
    );
    const user = userEvent.setup();

    // Menu akun belum tentu selesai dimuat waktu jadwalnya sudah tampil.
    await screen.findByText("Pesananmu");
    await user.click(await screen.findByRole("button", { name: JAM_MINGGU_INI }));

    const lembar = await screen.findByRole("dialog", { name: "Pesan konsultasi" });
    await user.type(within(lembar).getByLabelText("Topik"), "Bimbingan skripsi");
    await user.click(within(lembar).getByRole("button", { name: "Pesan konsultasi" }));

    const spanduk = await screen.findByRole("alert");
    expect(spanduk).toHaveTextContent("Jam itu baru saja dipesan mahasiswa lain");
    expect(spanduk).toHaveTextContent("Kamis, 3 Desember pukul 09:00");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("JadwalDosen: lembar dibuka lagi", () => {
  it("isinya kosong lagi dan Idempotency-Key-nya baru", async () => {
    const kunci: (string | null)[] = [];
    renderJadwal();
    server.use(
      http.post(`${BASE_URL}/bookings`, ({ request }) => {
        kunci.push(request.headers.get("Idempotency-Key"));
        return HttpResponse.json(
          { error: { code: "INTERNAL_ERROR", message: "galat" } },
          { status: 500 }
        );
      })
    );
    const user = userEvent.setup();
    await screen.findByText("Pesananmu");

    for (const topik of ["Bimbingan skripsi", "Nilai UTS"]) {
      await user.click(await screen.findByRole("button", { name: JAM_MINGGU_INI }));
      const lembar = await screen.findByRole("dialog", { name: "Pesan konsultasi" });
      expect(within(lembar).getByLabelText("Topik")).toHaveValue("");
      await user.type(within(lembar).getByLabelText("Topik"), topik);
      await user.click(within(lembar).getByRole("button", { name: "Pesan konsultasi" }));
      await within(lembar).findByRole("alert");
      await user.click(within(lembar).getByRole("button", { name: "Batal" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    }

    expect(kunci).toHaveLength(2);
    expect(kunci[1]).toBeTruthy();
    expect(kunci[1]).not.toBe(kunci[0]);
  });
});
