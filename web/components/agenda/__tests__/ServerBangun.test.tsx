import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServerBangun } from "../ServerBangun";

const sesi = vi.hoisted(() => ({ status: "loading" }));
vi.mock("@/lib/auth/AuthContext", () => ({
  useAuth: () => ({ auth: sesi }),
}));

const JUDUL = "Server demo sedang dinyalakan";

describe("ServerBangun", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sesi.status = "loading";
  });
  afterEach(() => vi.useRealTimers());

  it("baru muncul setelah 4 detik, lalu hilang begitu server menjawab", () => {
    const { rerender } = render(<ServerBangun />);
    act(() => vi.advanceTimersByTime(3999));
    expect(screen.queryByText(JUDUL)).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText(JUDUL)).toBeInTheDocument();

    sesi.status = "anonymous";
    rerender(<ServerBangun />);
    expect(screen.queryByText(JUDUL)).not.toBeInTheDocument();
  });

  it("tidak pernah muncul kalau server menjawab cepat", () => {
    const { rerender } = render(<ServerBangun />);
    act(() => vi.advanceTimersByTime(1000));
    sesi.status = "authenticated";
    rerender(<ServerBangun />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.queryByText(JUDUL)).not.toBeInTheDocument();
  });
});
