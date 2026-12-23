import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Paraf } from "@/components/agenda/Paraf";

function goresan(kunci: string) {
  const { container } = render(<Paraf kunci={kunci} label="Diparaf" />);
  return container.querySelector("path")!.getAttribute("d");
}

describe("Paraf", () => {
  it("kunci yang sama selalu dapat bentuk yang sama", () => {
    const id = "7f3c1a52-0b1e-4c57-9a55-2f1f6c0e8d11";
    const bentuk = new Set(Array.from({ length: 20 }, () => goresan(id)));
    expect(bentuk.size).toBe(1);
  });

  it("bentuknya beda-beda antar konsultasi", () => {
    const bentuk = new Set(["a", "b", "c", "d", "e", "f"].map(goresan));
    expect(bentuk.size).toBe(3);
  });
});
