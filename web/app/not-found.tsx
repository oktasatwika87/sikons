import type { Metadata } from "next";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { TautanTombol } from "@/components/agenda/TautanTombol";

export const metadata: Metadata = { title: "Halaman tidak ditemukan | SIKONS" };

export default function NotFound() {
  return (
    <HalamanBuku>
      <div className="a-nyasar">
        <b className="angka" aria-hidden="true">
          404
        </b>
        <h1>Halaman tidak ditemukan</h1>
        <p>
          Alamat ini tidak ada di SIKONS. Periksa tautannya, atau kembali ke
          halaman awal.
        </p>
        <TautanTombol varian="garis" href="/">
          Kembali ke halaman awal
        </TautanTombol>
      </div>
    </HalamanBuku>
  );
}
