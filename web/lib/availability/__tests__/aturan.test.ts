import { describe, expect, it } from "vitest";
import type { AvailabilityRule } from "@/lib/api/types";
import { keadaanAturan } from "@/lib/availability/aturan";

const HARI_INI = "2026-12-02";

function aturan(isi: Partial<AvailabilityRule>): AvailabilityRule {
  return {
    id: "aturan-1",
    lecturer_id: "dosen-1",
    day_of_week: 1,
    start_time: "09:00",
    end_time: "12:00",
    slot_duration_min: 30,
    effective_from: "2026-09-01",
    is_active: true,
    created_at: "2026-09-01T00:00:00Z",
    updated_at: "2026-09-01T00:00:00Z",
    ...isi,
  };
}

describe("keadaanAturan", () => {
  it.each([
    ["mulai besok", { effective_from: "2026-12-03" }, "belum-mulai"],
    ["mulai hari ini", { effective_from: "2026-12-02" }, "aktif"],
    ["berakhir besok", { effective_to: "2026-12-03" }, "aktif"],
    ["berakhir hari ini", { effective_to: "2026-12-02" }, "hari-terakhir"],
    ["berakhir kemarin", { effective_to: "2026-12-01" }, "berakhir"],
    ["tanpa tanggal berakhir", {}, "aktif"],
    ["dimatikan", { is_active: false }, "dijeda"],
    [
      "dimatikan di hari terakhirnya",
      { is_active: false, effective_to: "2026-12-02" },
      "dijeda",
    ],
    // Yang ini tidak bisa dilanjutkan lagi, jadi bukan "dijeda".
    [
      "dimatikan dan sudah lewat",
      { is_active: false, effective_to: "2026-12-01" },
      "berakhir",
    ],
  ] as const)("%s", (_, isi, keadaan) => {
    expect(keadaanAturan(aturan(isi), HARI_INI)).toBe(keadaan);
  });
});
