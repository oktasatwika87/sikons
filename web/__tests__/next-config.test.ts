/**
 * Test header keamanan di next.config.ts.
 *
 * Yang diuji di sini adalah konfigurasinya: header apa saja yang diminta ke
 * Next dan untuk path mana. Bahwa Next benar-benar mengirimnya hanya bisa
 * dicek dari hasil build yang sedang berjalan (`next build` lalu
 * `next start`), misalnya:
 *
 *   curl -sI http://localhost:3000/ | grep -iE 'x-frame|content-security|x-content-type|referrer'
 */

import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("next.config headers()", () => {
  it("memasang empat header keamanan untuk semua path, tanpa syarat", async () => {
    if (!nextConfig.headers) {
      throw new Error("next.config tidak punya headers()");
    }
    const aturan = await nextConfig.headers();
    const semuaPath = aturan.find((a) => a.source === "/:path*");

    // toEqual pada objek aturan utuh: kalau suatu hari ditambah has atau
    // missing, aturan ini hanya berlaku untuk request tertentu, dan test
    // ini gagal.
    expect(semuaPath).toEqual({
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    });
  });
});
