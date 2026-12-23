"use client";

import Link from "next/link";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { Tombol } from "@/components/agenda/Tombol";

/** Tampil kalau ada halaman yang rusak waktu dirender. */
export default function GalatHalaman({ reset }: { reset: () => void }) {
  return (
    <HalamanBuku>
      <div className="a-nyasar" role="alert">
        <h1>Ada yang tidak beres</h1>
        <p>
          Halaman ini gagal dimuat. Coba lagi, atau kembali ke halaman awal.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Tombol onClick={reset}>Coba lagi</Tombol>
          <Link className="f-tautan" href="/">
            Kembali ke halaman awal
          </Link>
        </div>
      </div>
    </HalamanBuku>
  );
}
