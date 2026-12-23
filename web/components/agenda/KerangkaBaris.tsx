import { Kerangka } from "./Kerangka";

/** Tiga baris halaman buku yang isinya masih dimuat. */
export function KerangkaBaris() {
  return [0, 1, 2].map((i) => (
    <div className="g-baris" key={i}>
      <div className="g-tgl">
        <Kerangka lebar={36} tinggi={30} />
        <Kerangka lebar={48} tinggi={16} />
      </div>
      <div className="g-jam">
        <Kerangka lebar={92} />
      </div>
      <div className="g-dosen">
        <Kerangka lebar="80%" />
      </div>
      <div className="g-topik">
        <Kerangka lebar="60%" />
      </div>
    </div>
  ));
}
