/**
 * Test halaman /ketersediaan: MSW integration tests.
 *
 * Test terpenting:
 * 1. Summary panel muncul dengan bookings_cancelled > 0 + penekanan visual
 * 2. ATURAN_BENTROK -> pesan spesifik
 */
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/lib/auth/AuthContext";
import KetersediaanPage from "@/app/ketersediaan/page";
import { sessionHandlers } from "@/lib/msw/session";
import type { UserResponse } from "@/lib/api/types";

// Mock next/navigation SEBELUM import component lain
const mockRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
};
const mockPathname = "/ketersediaan";

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => mockPathname,
}));

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Handler bootstrap sesi: role lecturer supaya nav tampilkan link ketersediaan. */
function meHandler(overrides?: { id?: string; role?: UserResponse["role"] }) {
  return sessionHandlers({
    user: {
      id: overrides?.id ?? "lecturer-1",
      email: "dosen@example.com",
      full_name: "Dr. Dosen",
      role: overrides?.role ?? "lecturer",
      is_active: true,
      created_at: new Date().toISOString(),
    },
  });
}

/** Rules handler: daftar kosong. */
function emptyRulesHandler() {
  return http.get(`${BASE_URL}/availability-rules`, () =>
    HttpResponse.json({ rules: [] })
  );
}

/** Exceptions handler: daftar kosong. */
function emptyExceptionsHandler() {
  return http.get(`${BASE_URL}/availability-exceptions`, ({ request }) => {
    const url = new URL(request.url);
    return HttpResponse.json({ exceptions: [] });
  });
}

/** Render halaman dengan provider. */
function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <KetersediaanPage />
      </AuthProvider>
    </QueryClientProvider>
  );
}

/** Angka "Konsultasi dibatalkan" di panel ringkasan. */
function jumlahDibatalkan(): HTMLElement {
  return screen.getByText("Konsultasi dibatalkan").nextElementSibling as HTMLElement;
}

describe("/ketersediaan page", () => {
  it("renders rules and exceptions sections", async () => {
    server.use(
      ...meHandler(),
      emptyRulesHandler(),
      emptyExceptionsHandler()
    );

    renderPage();

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Jadwal rutin" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Pengecualian" })
      ).toBeInTheDocument();
    });
  });

  it("summary panel appears with bookings_cancelled > 0 after creating rule", async () => {
    let callCount = 0;
    server.use(
      ...meHandler(),
      emptyRulesHandler(),
      emptyExceptionsHandler(),
      http.post(`${BASE_URL}/availability-rules`, () => {
        callCount++;
        return HttpResponse.json(
          {
            id: "new-rule-id",
            slots: {
              created: 6,
              deleted: 0,
              withdrawn: 0,
              restored: 0,
              bookings_cancelled: 2,
            },
          },
          { status: 201 }
        );
      }),
      // After mutation, re-fetch returns the new rule
      http.get(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json({ rules: [
          {
            id: "new-rule-id",
            lecturer_id: "lecturer-1",
            day_of_week: 1,
            start_time: "09:00",
            end_time: "12:00",
            slot_duration_min: 30,
            effective_from: "2026-09-14",
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ] })
      )
    );

    renderPage();

    // Klik tombol tambah aturan
    const addButton = await waitFor(() =>
      screen.getByRole("button", { name: "Tambah aturan" })
    );
    await userEvent.click(addButton);

    // Submit form
    const submitButton = await waitFor(() =>
      screen.getByRole("button", { name: "Simpan aturan" })
    );
    await userEvent.click(submitButton);

    // Summary panel harus muncul dengan bookings_cancelled
    await waitFor(() => expect(jumlahDibatalkan()).toHaveTextContent("2"));

    // Penekanan visual: spanduk peringatan di bawah angkanya
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mahasiswa terkait mungkin perlu Anda kabari langsung."
    );
  });

  it("summary panel appears with bookings_cancelled > 0 after ending rule", async () => {
    let callCount = 0;
    server.use(
      ...meHandler(),
      http.get(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json({ rules: [
          {
            id: "rule-1",
            lecturer_id: "lecturer-1",
            day_of_week: 1,
            start_time: "09:00",
            end_time: "12:00",
            slot_duration_min: 30,
            effective_from: "2026-09-01",
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ] })
      ),
      emptyExceptionsHandler(),
      http.patch(`${BASE_URL}/availability-rules/rule-1`, () => {
        callCount++;
        return HttpResponse.json({
          slots: {
            created: 0,
            deleted: 3,
            withdrawn: 1,
            restored: 0,
            bookings_cancelled: 1,
          },
        });
      }),
      // After mutation, re-fetch returns updated rule
      http.get(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json({ rules: [
          {
            id: "rule-1",
            lecturer_id: "lecturer-1",
            day_of_week: 1,
            start_time: "09:00",
            end_time: "12:00",
            slot_duration_min: 30,
            effective_from: "2026-09-01",
            effective_to: new Date().toISOString().slice(0, 10),
            is_active: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ] })
      )
    );

    renderPage();

    // Klik tombol "Akhiri" di baris aturannya
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Akhiri jadwal Senin 09:00 - 12:00",
      })
    );

    // Konfirmasi di dialog
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Akhiri jadwal" })
    );

    // Summary panel harus muncul dengan bookings_cancelled
    await waitFor(() => expect(jumlahDibatalkan()).toHaveTextContent("1"));
  });

  it("ATURAN_BENTROK -> shows specific error message", async () => {
    server.use(
      ...meHandler(),
      emptyRulesHandler(),
      emptyExceptionsHandler(),
      http.post(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json(
          {
            error: {
              code: "ATURAN_BENTROK",
              message: "Sudah ada aturan aktif di hari dan rentang jam yang sama",
            },
          },
          { status: 409 }
        )
      )
    );

    renderPage();

    // Klik tombol tambah aturan
    const addButton = await waitFor(() =>
      screen.getByRole("button", { name: "Tambah aturan" })
    );
    await userEvent.click(addButton);

    // Submit form (default values already filled)
    const submitButton = await waitFor(() =>
      screen.getByRole("button", { name: "Simpan aturan" })
    );
    await userEvent.click(submitButton);

    // Pesan error spesifik harus muncul
    await waitFor(() => {
      expect(
        screen.getByText((content) =>
          content.includes("Sudah ada aturan aktif di hari dan rentang jam yang sama")
        )
      ).toBeInTheDocument();
    });

    // Tombol submit masih aktif (tidak crash)
    expect(submitButton).toBeEnabled();
  });

  it("shows summary with zero bookings_cancelled without destructive styling", async () => {
    server.use(
      ...meHandler(),
      emptyRulesHandler(),
      emptyExceptionsHandler(),
      http.post(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json(
          {
            id: "new-rule-id",
            slots: {
              created: 6,
              deleted: 0,
              withdrawn: 0,
              restored: 0,
              bookings_cancelled: 0,
            },
          },
          { status: 201 }
        )
      ),
      http.get(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json({ rules: [
          {
            id: "new-rule-id",
            lecturer_id: "lecturer-1",
            day_of_week: 1,
            start_time: "09:00",
            end_time: "12:00",
            slot_duration_min: 30,
            effective_from: "2026-09-14",
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ] })
      )
    );

    renderPage();

    const addButton = await waitFor(() =>
      screen.getByRole("button", { name: "Tambah aturan" })
    );
    await userEvent.click(addButton);

    const submitButton = await waitFor(() =>
      screen.getByRole("button", { name: "Simpan aturan" })
    );
    await userEvent.click(submitButton);

    // Summary panel harus muncul tapi tanpa spanduk peringatan
    expect(
      await screen.findByRole("heading", {
        name: "Aturan Senin 09:00 - 12:00 disimpan",
      })
    ).toBeInTheDocument();
    expect(jumlahDibatalkan()).toHaveTextContent("0");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("bentrok ditulis di dalam lembar, dan isiannya tidak hilang", async () => {
    server.use(
      ...meHandler(),
      emptyRulesHandler(),
      emptyExceptionsHandler(),
      http.post(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json(
          { error: { code: "ATURAN_BENTROK", message: "bentrok" } },
          { status: 409 }
        )
      )
    );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Tambah aturan" }));
    const lembar = await screen.findByRole("dialog");
    await userEvent.selectOptions(within(lembar).getByLabelText("Hari"), "Kamis");
    await userEvent.click(within(lembar).getByRole("button", { name: "Simpan aturan" }));

    expect(await within(lembar).findByRole("alert")).toHaveTextContent(
      "Sudah ada aturan aktif di hari dan rentang jam yang sama"
    );
    expect(within(lembar).getByLabelText("Hari")).toHaveDisplayValue("Kamis");
  });

  it("aturan aktif tidak bisa dihapus, yang dijeda bisa", async () => {
    const aturan = {
      id: "aktif",
      lecturer_id: "lecturer-1",
      day_of_week: 1,
      start_time: "09:00",
      end_time: "12:00",
      slot_duration_min: 30,
      effective_from: "2026-09-01",
      is_active: true,
      created_at: "2026-09-01T00:00:00Z",
      updated_at: "2026-09-01T00:00:00Z",
    };
    server.use(
      ...meHandler(),
      emptyExceptionsHandler(),
      http.get(`${BASE_URL}/availability-rules`, () =>
        HttpResponse.json({
          rules: [aturan, { ...aturan, id: "jeda", day_of_week: 2, is_active: false }],
        })
      )
    );
    renderPage();

    // Tombol yang tampil untuk aturan di hari itu.
    const aksi = (hari: string) =>
      screen
        .getAllByRole("button", { name: new RegExp(`jadwal ${hari} `) })
        .map((tombol) => tombol.textContent);
    await screen.findByRole("heading", { name: "Senin" });
    expect(aksi("Senin")).toEqual(["Akhiri", "Jeda"]);
    expect(aksi("Selasa")).toEqual(["Lanjutkan", "Hapus"]);
  });
});
