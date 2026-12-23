import { describe, expect, it } from "vitest";
import { tujuanSetelahMasuk } from "@/lib/auth/tujuan";

describe("tujuanSetelahMasuk", () => {
  it.each(["/akun", "/konsultasi?status=completed&page=2", "/dosen/abc"])(
    "alamat di dalam aplikasi dipakai apa adanya: %s",
    (next) => {
      expect(tujuanSetelahMasuk(next)).toBe(next);
    }
  );

  it.each([
    "https://situs-lain.test",
    "//situs-lain.test",
    "/\\situs-lain.test",
    "/\t/situs-lain.test",
    "/\n/situs-lain.test",
    "javascript:alert(1)",
    "akun",
    "",
  ])("selain itu balik ke halaman depan: %j", (next) => {
    expect(tujuanSetelahMasuk(next)).toBe("/");
  });

  it("tidak ada, atau ditulis dua kali", () => {
    expect(tujuanSetelahMasuk(undefined)).toBe("/");
    expect(tujuanSetelahMasuk(["/akun", "/dosen"])).toBe("/");
  });
});
