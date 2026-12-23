import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { describe, expect, it, beforeAll, afterEach, afterAll, vi } from "vitest";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AuthProvider, useAuth } from "@/lib/auth/AuthContext";
import { setupServer } from "msw/node";
import { sessionHandlers, anonymousHandlers } from "@/lib/msw/session";

const BASE_URL = "http://localhost:8080/api/v1";
const server = setupServer();
const replace = vi.fn();
const router = { replace, push: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/akun",
  notFound: vi.fn(),
}));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  replace.mockClear();
});
afterAll(() => server.close());

function ProtectedContent() {
  return <span data-testid="content">konten terproteksi</span>;
}

describe("RequireAuth", () => {
  it('status "loading": tampilkan Memuat, ProtectedContent tidak tampil', async () => {
    // /auth/me tidak pernah resolve -> auth.status = loading selamanya
    server.use(
      http.post(`${BASE_URL}/auth/refresh`, () => new Promise(() => {}))
    );

    render(
      <AuthProvider>
        <RequireAuth>
          <ProtectedContent />
        </RequireAuth>
      </AuthProvider>
    );

    // RequireAuth render "Memuat..." saat loading
    expect(screen.getByText("Memuat…")).toBeInTheDocument();
    // ProtectedContent tidak boleh tampil
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();
  });

  it('status "anonymous": ProtectedContent tidak tampil (redirect ke /login)', async () => {
    server.use(
      ...anonymousHandlers()
    );

    render(
      <AuthProvider>
        <RequireAuth>
          <ProtectedContent />
        </RequireAuth>
      </AuthProvider>
    );

    await waitFor(() => {
      // RequireAuth redirect ke /login dan tampilkan "Memuat..." (anonymous = loading)
      expect(screen.getByText("Memuat…")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();
  });

  it('status "authenticated": ProtectedContent tampil', async () => {
    server.use(
      ...sessionHandlers({
        user: {
          id: "u1",
          email: "test@example.com",
          full_name: "Test User",
          role: "student",
          is_active: true,
          created_at: new Date().toISOString(),
        },
      })
    );

    render(
      <AuthProvider>
        <RequireAuth>
          <ProtectedContent />
        </RequireAuth>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.queryByText("Memuat…")).not.toBeInTheDocument();
    });
    expect(screen.getByTestId("content")).toBeInTheDocument();
  });
});

describe("RequireAuth: diarahkan ke mana", () => {
  function masukSebagai(role: "student" | "lecturer" | "admin") {
    server.use(
      ...sessionHandlers({
        user: {
          id: "u1",
          email: "test@example.com",
          full_name: "Test User",
          role,
          is_active: true,
          created_at: new Date().toISOString(),
        },
      })
    );
  }

  it.each([
    ["student", "lecturer", "/dosen"],
    ["lecturer", "student", "/dashboard"],
    ["admin", "student", "/akun"],
  ] as const)("%s membuka halaman %s -> %s", async (role, peran, tujuan) => {
    masukSebagai(role);
    render(
      <AuthProvider>
        <RequireAuth peran={[peran]}>
          <ProtectedContent />
        </RequireAuth>
      </AuthProvider>
    );

    await waitFor(() => expect(replace.mock.calls).toEqual([[tujuan]]));
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();
  });

  it("belum pernah masuk -> /login dengan alamat asalnya", async () => {
    server.use(...anonymousHandlers());
    render(
      <AuthProvider>
        <RequireAuth>
          <ProtectedContent />
        </RequireAuth>
      </AuthProvider>
    );
    await waitFor(() =>
      expect(replace.mock.calls).toEqual([["/login?next=%2Fakun"]])
    );
  });

  it("sesinya habis di tengah jalan -> /login?sesi=berakhir", async () => {
    masukSebagai("student");
    function Perpanjang() {
      const { refreshTokens } = useAuth();
      return (
        <button type="button" onClick={() => void refreshTokens()}>
          Perpanjang
        </button>
      );
    }
    render(
      <AuthProvider>
        <RequireAuth>
          <Perpanjang />
        </RequireAuth>
      </AuthProvider>
    );

    const tombol = await screen.findByRole("button", { name: "Perpanjang" });
    server.use(...anonymousHandlers());
    await userEvent.click(tombol);
    await waitFor(() =>
      expect(replace.mock.calls).toEqual([["/login?sesi=berakhir&next=%2Fakun"]])
    );
  });
});
