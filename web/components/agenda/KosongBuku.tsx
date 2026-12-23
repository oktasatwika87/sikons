import type { ReactNode } from "react";

interface KosongBukuProps {
  judul: string;
  aksi?: ReactNode;
  children?: ReactNode;
}

/** Isi halaman buku waktu datanya belum ada. */
export function KosongBuku({ judul, aksi, children }: KosongBukuProps) {
  return (
    <div className="g-kosong">
      <b>{judul}</b>
      {children && <p>{children}</p>}
      {aksi}
    </div>
  );
}
