"use client";

import { useId, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";

export interface AtributIsian {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

interface IsianProps {
  label: ReactNode;
  nomor?: number;
  salah?: string;
  bantuan?: string;
  /** Terima atribut yang harus dipasang di input, textarea, atau select. */
  children: (atribut: AtributIsian) => ReactNode;
}

/** Label, isian, dan pesan salahnya dalam satu susunan. */
export function Isian({ label, nomor, salah, bantuan, children }: IsianProps) {
  const id = useId();
  const idSalah = `${id}-salah`;
  const idBantuan = `${id}-bantuan`;
  const keterangan = [salah && idSalah, bantuan && idBantuan]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="f-isian">
      <span className="f-label">
        {nomor !== undefined && <i aria-hidden="true">{nomor}</i>}
        <label htmlFor={id}>{label}</label>
      </span>
      {children({
        id,
        "aria-invalid": salah ? true : undefined,
        "aria-describedby": keterangan || undefined,
      })}
      {salah && (
        <p className="f-salah" id={idSalah}>
          <CircleAlert className="ic" strokeWidth={1.75} aria-hidden="true" />
          {salah}
        </p>
      )}
      {bantuan && (
        <p className="f-kecil" id={idBantuan}>
          {bantuan}
        </p>
      )}
    </div>
  );
}
