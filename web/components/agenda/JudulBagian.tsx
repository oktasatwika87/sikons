import type { ReactNode } from "react";

interface JudulBagianProps {
  id: string;
  judul: ReactNode;
  keterangan?: ReactNode;
  aksi?: ReactNode;
}

/** Judul di atas satu halaman buku, kalau satu layar punya beberapa. */
export function JudulBagian({ id, judul, keterangan, aksi }: JudulBagianProps) {
  return (
    <div className="d-judul-bagian">
      <div>
        <h2 id={id}>{judul}</h2>
        {keterangan && <p>{keterangan}</p>}
      </div>
      {aksi}
    </div>
  );
}
