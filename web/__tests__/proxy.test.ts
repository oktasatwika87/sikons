// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";

const RAHASIA = "r".repeat(32);

function minta(headers: Record<string, string> = {}) {
  return proxy(
    new NextRequest("https://sikons.contoh.id/api/v1/lecturers?q=budi", {
      headers,
    })
  );
}

/** Header yang diteruskan Next ke tujuan rewrite. */
const diteruskan = (res: Response, nama: string) =>
  res.headers.get(`x-middleware-request-${nama}`);

describe("proxy", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("tanpa API_ORIGIN tidak meneruskan apa pun", () => {
    vi.stubEnv("API_ORIGIN", "");
    expect(minta().headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("meneruskan path dan query apa adanya, plus IP pengunjung", () => {
    vi.stubEnv("API_ORIGIN", "https://api.contoh.id");
    vi.stubEnv("PROXY_SECRET", RAHASIA);
    const res = minta({ "x-real-ip": "203.0.113.7" });

    expect(res.headers.get("x-middleware-rewrite")).toBe(
      "https://api.contoh.id/api/v1/lecturers?q=budi"
    );
    expect(diteruskan(res, "x-sikons-ip")).toBe("203.0.113.7");
    expect(diteruskan(res, "x-sikons-rahasia")).toBe(RAHASIA);
  });

  it("IP karangan dari browser tidak ikut diteruskan", () => {
    vi.stubEnv("API_ORIGIN", "https://api.contoh.id");
    vi.stubEnv("PROXY_SECRET", "");
    const res = minta({
      "x-sikons-ip": "1.1.1.1",
      "x-sikons-rahasia": "tebakan",
    });

    expect(diteruskan(res, "x-sikons-ip")).toBeNull();
    expect(diteruskan(res, "x-sikons-rahasia")).toBeNull();
  });
});
