/**
 * Test halaman masuk: tujuan setelah berhasil masuk, akun demo, dan pesannya.
 *
 * - Tanpa ?next=, atau isinya kosong -> "/".
 * - Dengan ?next=/akun -> "/akun".
 *
 * Yang dirender halaman /login, bukan cuma formulirnya, karena ?next= dibaca di
 * halaman. next/navigation di-mock karena bukan layer HTTP.
 */
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { anonymousHandlers } from "@/lib/msw/session";

const mockRouter = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => "/login",
}));

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.clearAllMocks();
});
afterAll(() => server.close());

// Impor SETELAH vi.mock: agar hook dapat versi yang sudah di-mock.
const { default: LoginPage } = await import("@/app/login/page");
const { AuthProvider } = await import("@/lib/auth/AuthContext");

async function bukaLogin(searchParams: Record<string, string>) {
  const halaman = await LoginPage({
    params: Promise.resolve({}),
    searchParams: Promise.resolve(searchParams),
  });
  render(<AuthProvider>{halaman}</AuthProvider>);
}

/** Buka /login dengan parameter ini, lalu masuk dengan akun yang benar. */
async function masukDari(searchParams: Record<string, string>) {
  server.use(
    ...anonymousHandlers(),
    http.post(`${BASE_URL}/auth/login`, () =>
      HttpResponse.json({
        user: {
          id: "u1",
          email: "mahasiswa@uni.ac.id",
          full_name: "Mahasiswa Test",
          role: "student",
          is_active: true,
          created_at: new Date().toISOString(),
        },
        access_token: "test-access-token",
        expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
        refresh_expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      })
    )
  );
  await bukaLogin(searchParams);

  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), "mahasiswa@uni.ac.id");
  await user.type(screen.getByLabelText("Kata sandi"), "password123");
  expect(mockRouter.replace).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Masuk" }));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
}

describe("halaman masuk: tujuan setelah berhasil masuk", () => {
  it("tanpa ?next= -> pindah ke /", async () => {
    await masukDari({});
    expect(mockRouter.replace.mock.calls).toEqual([["/"]]);
  });

  it("dengan ?next=/akun -> pindah ke /akun (bukan /)", async () => {
    await masukDari({ next: "/akun" });
    expect(mockRouter.replace.mock.calls).toEqual([["/akun"]]);
  });

  it("dengan ?next= kosong -> pindah ke /", async () => {
    await masukDari({ next: "" });
    expect(mockRouter.replace.mock.calls).toEqual([["/"]]);
  });
});

describe("halaman masuk: akun demo", () => {
  it.each([
    ["Mahasiswa", "ani@sikons.test"],
    ["Dosen", "budi@sikons.test"],
  ])("tombol %s mengisi formulir tanpa langsung masuk", async (peran, email) => {
    server.use(...anonymousHandlers());
    await bukaLogin({});
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${peran}`) }));

    expect(screen.getByLabelText("Email")).toHaveValue(email);
    expect(screen.getByLabelText("Kata sandi")).toHaveValue("password123");
    // Tinggal tekan Enter.
    expect(screen.getByRole("button", { name: "Masuk" })).toHaveFocus();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});

describe("halaman masuk: pesan", () => {
  const SESI_BERAKHIR = "Sesi kamu sudah berakhir. Masuk lagi untuk melanjutkan.";

  it("?sesi=berakhir menjelaskan kenapa harus masuk lagi", async () => {
    server.use(...anonymousHandlers());
    await bukaLogin({ sesi: "berakhir" });
    expect(screen.getByRole("status")).toHaveTextContent(SESI_BERAKHIR);
  });

  it.each([
    [401, "INVALID_CREDENTIALS", undefined, "Email atau kata sandi salah."],
    [
      429,
      "TOO_MANY_REQUESTS",
      { retry_after_seconds: 30 },
      "Terlalu banyak percobaan. Coba lagi dalam 30 detik.",
    ],
  ])("ditolak %i %s", async (status, code, details, pesan) => {
    server.use(
      ...anonymousHandlers(),
      http.post(`${BASE_URL}/auth/login`, () =>
        HttpResponse.json({ error: { code, message: "pesan server", details } }, { status })
      )
    );
    await bukaLogin({ sesi: "berakhir" });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "mahasiswa@uni.ac.id");
    await user.type(screen.getByLabelText("Kata sandi"), "password123");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(pesan);
    expect(screen.queryByText(SESI_BERAKHIR)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Masuk" })).toBeEnabled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});
