import { Spanduk } from "./Spanduk";
import { Tombol } from "./Tombol";

/** Pesan waktu data gagal diambil, dengan tombol untuk mengulang. */
export function GagalMuat({ onCoba }: { onCoba: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Spanduk varian="galat" judul="Data tidak bisa dimuat">
        Periksa koneksi internet, lalu coba lagi.
      </Spanduk>
      <Tombol varian="tenang" kecil onClick={onCoba}>
        Coba lagi
      </Tombol>
    </div>
  );
}
