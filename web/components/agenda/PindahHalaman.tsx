import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tombol } from "./Tombol";

interface PindahHalamanProps {
  label: string;
  halaman: number;
  totalHalaman: number;
  onPindah: (halaman: number) => void;
}

/** Tombol pindah halaman. Tidak tampil kalau halamannya cuma satu. */
export function PindahHalaman({
  label,
  halaman,
  totalHalaman,
  onPindah,
}: PindahHalamanProps) {
  if (totalHalaman <= 1) return null;
  return (
    <nav
      aria-label={label}
      className="mt-6 flex flex-wrap items-center justify-center gap-4"
    >
      <Tombol
        varian="tenang"
        kecil
        disabled={halaman <= 1}
        onClick={() => onPindah(halaman - 1)}
      >
        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
        Halaman sebelumnya
      </Tombol>
      <span className="f-kecil angka">
        Hal. {halaman} dari {totalHalaman}
      </span>
      <Tombol
        varian="tenang"
        kecil
        disabled={halaman >= totalHalaman}
        onClick={() => onPindah(halaman + 1)}
      >
        Halaman berikutnya
        <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </Tombol>
    </nav>
  );
}
