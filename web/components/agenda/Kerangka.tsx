interface KerangkaProps {
  lebar?: number | string;
  tinggi?: number | string;
}

/** Balok abu-abu pengganti isi yang masih dimuat. */
export function Kerangka({ lebar = "100%", tinggi = 20 }: KerangkaProps) {
  return (
    <span
      className="kerangka"
      style={{ width: lebar, height: tinggi }}
      aria-hidden="true"
    />
  );
}
