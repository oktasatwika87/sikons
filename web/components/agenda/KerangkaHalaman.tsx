import { HalamanBuku } from "./HalamanBuku";
import { Kerangka } from "./Kerangka";
import { KerangkaBaris } from "./KerangkaBaris";

/** Bentuk halaman selagi sesi masuknya diperiksa. */
export function KerangkaHalaman() {
  return (
    <div aria-busy="true">
      <p className="sr-only">Memuat…</p>
      <div className="g-kepala">
        <div className="flex flex-col gap-3">
          <Kerangka lebar={220} tinggi={40} />
          <Kerangka lebar={300} tinggi={20} />
        </div>
      </div>
      <HalamanBuku>
        <KerangkaBaris />
      </HalamanBuku>
    </div>
  );
}
