import { useId } from "react";

interface SegmenProps<T extends string | number> {
  label: string;
  nomor?: number;
  bantuan?: string;
  pilihan: { nilai: T; label: string }[];
  nilai: T;
  onPilih: (nilai: T) => void;
}

/** Beberapa tombol berjajar, satu yang terpilih. */
export function Segmen<T extends string | number>({
  label,
  nomor,
  bantuan,
  pilihan,
  nilai,
  onPilih,
}: SegmenProps<T>) {
  const id = useId();
  return (
    <div className="f-isian">
      <span className="f-label">
        {nomor !== undefined && <i aria-hidden="true">{nomor}</i>}
        <span id={id}>{label}</span>
      </span>
      <div className="t-segmen" role="group" aria-labelledby={id}>
        {pilihan.map((p) => (
          <button
            key={p.nilai}
            type="button"
            aria-pressed={p.nilai === nilai}
            onClick={() => onPilih(p.nilai)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {bantuan && <p className="f-kecil">{bantuan}</p>}
    </div>
  );
}
