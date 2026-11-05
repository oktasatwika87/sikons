import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn dengan ukuran huruf tambahan", () => {
  it.each(["text-mini", "text-jam", "text-jam-besar", "text-judul-masuk"])(
    "%s tidak dibuang saat digabung dengan warna teks",
    (ukuran) => {
      expect(cn(ukuran, "text-muted-foreground")).toBe(
        `${ukuran} text-muted-foreground`
      );
    }
  );

  it("ukuran tambahan tetap saling menimpa dengan ukuran bawaan", () => {
    expect(cn("text-sm", "text-jam")).toBe("text-jam");
    expect(cn("text-jam", "text-base")).toBe("text-base");
  });
});
