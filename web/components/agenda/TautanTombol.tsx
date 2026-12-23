import type { ComponentProps } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { kelasTombol, type GayaTombol } from "./kelas-tombol";

type TautanTombolProps = ComponentProps<typeof Link> & GayaTombol;

/** Tautan yang tampil seperti Tombol. */
export function TautanTombol({
  varian,
  kecil,
  penuh,
  className,
  ...sisa
}: TautanTombolProps) {
  return (
    <Link
      {...sisa}
      className={cn(
        kelasTombol({ varian, kecil, penuh }),
        "inline-flex items-center justify-center gap-2 no-underline",
        className
      )}
    />
  );
}
