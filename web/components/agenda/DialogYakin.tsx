"use client";

import { useMutation } from "@tanstack/react-query";
import { Dialog } from "./Dialog";
import { Spanduk } from "./Spanduk";
import { Tombol } from "./Tombol";

interface DialogYakinProps {
  buka: boolean;
  judul: string;
  deskripsi: string;
  /** Teks tombol yang menjalankan aksinya. */
  tombol: string;
  jalankan: () => Promise<unknown>;
  onTutup: () => void;
}

/** Minta kepastian untuk aksi yang tidak bisa dibatalkan begitu saja. */
export function DialogYakin({
  buka,
  judul,
  deskripsi,
  tombol,
  jalankan,
  onTutup,
}: DialogYakinProps) {
  const { mutate, isPending, isError } = useMutation({ mutationFn: jalankan });

  const tutup = () => {
    if (!isPending) onTutup();
  };

  return (
    <Dialog
      buka={buka}
      onTutup={tutup}
      judul={judul}
      deskripsi={deskripsi}
      kaki={
        <>
          <Tombol varian="tenang" onClick={tutup}>
            Kembali
          </Tombol>
          <Tombol
            varian="hapus"
            sibuk={isPending}
            labelSibuk="Menyimpan"
            onClick={() => mutate(undefined, { onSuccess: onTutup })}
          >
            {tombol}
          </Tombol>
        </>
      }
    >
      {isError && <Spanduk varian="galat">Belum tersimpan. Coba lagi.</Spanduk>}
    </Dialog>
  );
}
