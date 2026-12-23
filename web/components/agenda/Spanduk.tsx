import type { ReactNode } from "react";
import { Check, CircleAlert, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type VarianSpanduk = "galat" | "ok" | "awas" | "info";

const GAYA = {
  galat: { kelas: "f-galat", Ikon: CircleAlert, peran: "alert" },
  awas: { kelas: "j-awas", Ikon: TriangleAlert, peran: "alert" },
  ok: { kelas: "f-ok", Ikon: Check, peran: "status" },
  info: { kelas: "f-info", Ikon: Info, peran: "status" },
} as const;

interface SpandukProps {
  varian: VarianSpanduk;
  judul?: string;
  /** Pengganti ikon bawaan. */
  ikon?: LucideIcon;
  onTutup?: () => void;
  className?: string;
  children: ReactNode;
}

/** Pesan berwarna untuk hasil aksi, peringatan, atau galat. */
export function Spanduk({
  varian,
  judul,
  ikon,
  onTutup,
  className,
  children,
}: SpandukProps) {
  const { kelas, peran } = GAYA[varian];
  const Ikon = ikon ?? GAYA[varian].Ikon;
  return (
    <div className={cn("f-pesan", kelas, className)} role={peran}>
      <Ikon className="ic" strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0">
        {judul && <p className="j-spanduk-judul">{judul}</p>}
        <p className={judul ? "font-medium" : undefined}>{children}</p>
      </div>
      {onTutup && (
        <button
          type="button"
          className="j-tutup"
          aria-label="Tutup pesan"
          onClick={onTutup}
        >
          <X className="ic" strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
