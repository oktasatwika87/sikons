import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LembarBooking } from "@/components/booking/LembarBooking";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { sessionHandlers } from "@/lib/msw/session";

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const SLOT = {
  id: "slot-1",
  start_at: "2026-12-07T09:00:00+07:00",
  end_at: "2026-12-07T09:30:00+07:00",
  status: "open",
};

function galat(status: number, code: string) {
  return HttpResponse.json({ error: { code, message: code } }, { status });
}

/**
 * Render lembar yang sudah terbuka. Balasan POST /bookings diambil berurutan
 * dari `balasan`, dan kunci idempotensi tiap permintaan dicatat.
 */
function renderLembar(...balasan: Response[]) {
  const kunci: (string | null)[] = [];
  const onKeburu = vi.fn();
  server.use(
    ...sessionHandlers({
      user: {
        id: "mhs-1",
        email: "mhs@example.com",
        full_name: "Mahasiswa Uji",
        role: "student",
        is_active: true,
        created_at: "2026-09-01T00:00:00Z",
      },
    }),
    http.post(`${BASE_URL}/bookings`, ({ request }) => {
      kunci.push(request.headers.get("Idempotency-Key"));
      return balasan[kunci.length - 1];
    })
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <LembarBooking
          buka
          slot={SLOT}
          lecturerId="dosen-1"
          lecturerName="Dr. Dosen"
          terjadwal={[]}
          onTutup={vi.fn()}
          onKeburu={onKeburu}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
  return { kunci, onKeburu };
}

const tombolPesan = () => screen.getByRole("button", { name: "Pesan konsultasi" });

async function isiLaluKirim(topik = "Bimbingan skripsi") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Topik"), topik);
  await user.click(tombolPesan());
  return user;
}

describe("LembarBooking", () => {
  it("topik kosong atau terlalu pendek tidak dikirim", async () => {
    const { kunci } = renderLembar();
    const user = userEvent.setup();

    await user.click(tombolPesan());
    expect(screen.getByText("Topik belum diisi.")).toBeInTheDocument();

    // Spasi di ujung tidak ikut dihitung.
    await user.type(screen.getByLabelText("Topik"), " ab ");
    expect(screen.getByText("Topik minimal 3 karakter.")).toBeInTheDocument();
    await user.click(tombolPesan());
    expect(kunci).toEqual([]);
  });

  it("SLOT_TOO_SOON mematikan tombol, karena percobaan ulang pasti gagal", async () => {
    const { kunci } = renderLembar(galat(422, "SLOT_TOO_SOON"));
    const user = await isiLaluKirim();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Jam ini sudah terlalu dekat"
    );
    expect(tombolPesan()).toBeDisabled();
    // Enter di isian juga tidak boleh mengirim lagi.
    await user.type(screen.getByLabelText("Topik"), "{Enter}");
    expect(kunci).toHaveLength(1);
  });

  it("BOOKING_LIMIT_REACHED memberi jalan ke halaman Konsultasi", async () => {
    renderLembar(galat(409, "BOOKING_LIMIT_REACHED"));
    await isiLaluKirim();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kamu sudah punya 3 konsultasi aktif"
    );
    expect(screen.getByRole("link", { name: "halaman Konsultasi" })).toHaveAttribute(
      "href",
      "/konsultasi"
    );
    expect(tombolPesan()).toBeEnabled();
  });

  it("jam yang ditutup dosen dilaporkan ke halaman jadwal", async () => {
    const { onKeburu } = renderLembar(galat(409, "SLOT_WITHDRAWN"));
    await isiLaluKirim();
    await waitFor(() => expect(onKeburu.mock.calls).toEqual([["ditutup"]]));
  });

  it("percobaan ulang di lembar yang sama memakai Idempotency-Key yang sama", async () => {
    const { kunci } = renderLembar(
      galat(500, "INTERNAL_ERROR"),
      HttpResponse.json({ id: "booking-1" }, { status: 201 })
    );
    const user = await isiLaluKirim();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Pesanan belum terkirim. Coba lagi."
    );
    await user.click(tombolPesan());

    expect(
      await screen.findByRole("heading", { name: "Konsultasi terjadwal" })
    ).toBeInTheDocument();
    expect(kunci).toHaveLength(2);
    expect(kunci[0]).toBeTruthy();
    expect(kunci[1]).toBe(kunci[0]);
  });
});
