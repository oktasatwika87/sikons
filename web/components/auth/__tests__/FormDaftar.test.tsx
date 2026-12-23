import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { FormDaftar } from "@/components/auth/FormDaftar";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { anonymousHandlers } from "@/lib/msw/session";

const mockRouter = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => mockRouter }));

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.clearAllMocks();
});
afterAll(() => server.close());

/** Isi formulir dengan data yang benar, lalu kirim. */
async function daftar(balasan: Response) {
  server.use(
    ...anonymousHandlers(),
    http.post(`${BASE_URL}/auth/register`, () => balasan)
  );
  render(
    <AuthProvider>
      <FormDaftar />
    </AuthProvider>
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nama lengkap"), "Mahasiswa Uji");
  await user.type(screen.getByLabelText("NIM"), "2206123456");
  await user.type(screen.getByLabelText("Email"), "mhs@example.com");
  await user.type(screen.getByLabelText("Kata sandi"), "password123");
  await user.click(screen.getByRole("button", { name: "Buat akun" }));
  return user;
}

function galat(status: number, code: string, details?: object) {
  return HttpResponse.json(
    { error: { code, message: "pesan server", details } },
    { status }
  );
}

describe("FormDaftar", () => {
  it("berhasil -> lanjut ke halaman masuk", async () => {
    await daftar(HttpResponse.json({ id: "u1" }, { status: 201 }));
    await waitFor(() =>
      expect(mockRouter.push.mock.calls).toEqual([["/login?terdaftar=1"]])
    );
  });

  it.each([
    ["EMAIL_TAKEN", "Email", "Email ini sudah terdaftar."],
    ["IDENTITY_NUMBER_TAKEN", "NIM", "NIM ini sudah terdaftar."],
  ])("%s ditulis di isiannya, dan hilang begitu diubah", async (kode, label, pesan) => {
    const user = await daftar(galat(409, kode));

    expect(await screen.findByText(pesan)).toBeInTheDocument();
    const isian = screen.getByLabelText(label);
    expect(isian).toHaveAttribute("aria-invalid", "true");
    expect(isian).toHaveFocus();
    expect(mockRouter.push).not.toHaveBeenCalled();

    await user.type(isian, "x");
    expect(screen.queryByText(pesan)).not.toBeInTheDocument();
  });

  it("terlalu sering mencoba -> diberi tahu harus menunggu berapa lama", async () => {
    await daftar(galat(429, "TOO_MANY_REQUESTS", { retry_after_seconds: 42 }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Terlalu banyak percobaan. Coba lagi dalam 42 detik."
    );
    expect(screen.getByRole("button", { name: "Buat akun" })).toBeEnabled();
  });
});
