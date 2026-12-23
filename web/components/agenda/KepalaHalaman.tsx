import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface KepalaHalamanProps {
  judul: ReactNode;
  kode?: ReactNode;
  ringkas?: ReactNode;
  aksi?: ReactNode;
  className?: string;
}

/** Judul halaman, kalimat ringkasnya, dan aksi di sisi kanan. */
export function KepalaHalaman({
  judul,
  kode,
  ringkas,
  aksi,
  className,
}: KepalaHalamanProps) {
  return (
    <div className={cn("g-kepala", className)}>
      <div>
        {kode && <p className="j-kode">{kode}</p>}
        <h1 className="g-judul">{judul}</h1>
        {ringkas && (
          <p className="g-ringkas" aria-live="polite">
            {ringkas}
          </p>
        )}
      </div>
      {aksi}
    </div>
  );
}
