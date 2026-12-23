import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Selembar halaman buku dengan garis margin merah. */
export function HalamanBuku({ className, ...sisa }: ComponentProps<"section">) {
  return <section {...sisa} className={cn("g-buku", className)} />;
}
