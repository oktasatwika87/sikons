import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BarisLipatProps {
  /** Baris menyusut sampai habis kalau true. */
  tutup?: boolean;
  children: ReactNode;
}

/** Pembungkus baris yang bisa menyusut sebelum dibuang dari daftar. */
export function BarisLipat({ tutup = false, children }: BarisLipatProps) {
  return (
    <div className={cn("g-lipat", tutup && "tutup")} inert={tutup}>
      <div>{children}</div>
    </div>
  );
}
