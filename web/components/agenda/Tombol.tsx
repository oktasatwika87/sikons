import type { ButtonHTMLAttributes, MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { kelasTombol, type GayaTombol } from "./kelas-tombol";

interface TombolProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    GayaTombol {
  sibuk?: boolean;
  /** Teks pengganti selama sibuk, misalnya "Menyimpan". */
  labelSibuk?: string;
}

/**
 * Tombol buku agenda. Selama sibuk tombol tidak dimatikan supaya fokusnya
 * tidak hilang, tapi kliknya diabaikan.
 */
export function Tombol({
  varian,
  kecil,
  penuh,
  sibuk = false,
  labelSibuk,
  className,
  type = "button",
  onClick,
  children,
  ...sisa
}: TombolProps) {
  const klik = (e: MouseEvent<HTMLButtonElement>) => {
    if (sibuk) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  return (
    <button
      {...sisa}
      type={type}
      onClick={klik}
      aria-busy={sibuk || undefined}
      className={cn(
        kelasTombol({ varian, kecil, penuh }),
        !labelSibuk && "inline-flex items-center justify-center gap-2",
        sibuk && "sibuk",
        className
      )}
    >
      {labelSibuk ? (
        <span className="tukar">
          <span aria-hidden={sibuk || undefined}>{children}</span>
          <span aria-hidden={!sibuk || undefined}>
            <span className="putar" aria-hidden="true" />
            {labelSibuk}
          </span>
        </span>
      ) : (
        children
      )}
    </button>
  );
}
