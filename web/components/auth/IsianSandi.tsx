"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Isian } from "@/components/agenda/Isian";

interface IsianSandiProps extends Omit<ComponentProps<"input">, "type"> {
  nomor: number;
  salah?: string;
  bantuan?: string;
}

/** Isian kata sandi dengan tombol untuk melihat ketikannya. */
export function IsianSandi({ nomor, salah, bantuan, ...sisa }: IsianSandiProps) {
  const [tampil, setTampil] = useState(false);
  const Mata = tampil ? EyeOff : Eye;

  return (
    <Isian label="Kata sandi" nomor={nomor} salah={salah} bantuan={bantuan}>
      {(atribut) => (
        <div className="f-sandi">
          <input
            {...sisa}
            {...atribut}
            className="f-input"
            type={tampil ? "text" : "password"}
          />
          <button
            type="button"
            className="f-mata"
            aria-label={tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            onClick={() => setTampil(!tampil)}
          >
            <Mata className="ic" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
    </Isian>
  );
}
