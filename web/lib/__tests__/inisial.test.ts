import { describe, expect, it } from "vitest";
import { inisial } from "@/lib/inisial";

describe("inisial", () => {
  it.each([
    ["Ani Lestari", "AL"],
    ["Dr. Budi Santoso", "BS"],
    ["Siti Rahayu, M.T.", "SR"],
    ["Prof. Dr. Ahmad Wijaya Kusuma, S.Kom., M.Kom.", "AW"],
    ["Rina", "R"],
    // Gelar di belakang koma kadang ditulis tanpa titik.
    ["Rina, MT", "R"],
    ["  dedi   kurniawan ", "DK"],
  ])("%s jadi %s", (nama, hasil) => {
    expect(inisial(nama)).toBe(hasil);
  });

  it("nama yang isinya cuma singkatan tetap punya satu huruf", () => {
    expect(inisial("A. B.")).toBe("A");
  });
});
