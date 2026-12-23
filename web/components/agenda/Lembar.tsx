"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useFokusTerkurung } from "@/hooks/useFokusTerkurung";
import { useMediaQuery } from "@/hooks/useMediaQuery";

interface IsiLembarProps {
  onTutup: () => void;
  judul: string;
  kode?: string;
  /** Catatan kecil di atas kaki, di bawah garis sobekan. */
  sobekan?: ReactNode;
  kaki?: ReactNode;
  children: ReactNode;
}

interface LembarProps extends IsiLembarProps {
  buka: boolean;
}

/** Lembar dari sisi kanan. Di HP lembarnya naik dari bawah. */
export function Lembar({ buka, ...isi }: LembarProps) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>{buka && <IsiLembar key="lembar" {...isi} />}</AnimatePresence>,
    document.body
  );
}

function IsiLembar({
  onTutup,
  judul,
  kode,
  sobekan,
  kaki,
  children,
}: IsiLembarProps) {
  const idJudul = useId();
  const wadah = useRef<HTMLElement>(null);
  const refJudul = useRef<HTMLHeadingElement>(null);
  const hp = useMediaQuery("(max-width: 760px)");
  useFokusTerkurung(wadah, refJudul, onTutup);

  // Judul berganti artinya isi lembarnya berganti, dan tombol yang tadi
  // difokus bisa saja sudah hilang.
  useEffect(() => {
    refJudul.current?.focus({ preventScroll: true });
  }, [judul]);

  const tersembunyi = hp ? { y: "100%" } : { x: "100%" };

  return (
    <>
      <m.div
        className="j-tirai"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={onTutup}
      />
      <m.aside
        ref={wadah}
        className="j-lembar"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        tabIndex={-1}
        initial={tersembunyi}
        animate={{ x: 0, y: 0 }}
        exit={{
          ...tersembunyi,
          transition: { duration: 0.22, ease: [0.4, 0, 1, 1] },
        }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="j-pegangan" aria-hidden="true" />
        <div className="j-lembar-kepala">
          <div>
            {kode && <p className="j-kode">{kode}</p>}
            <h2 id={idJudul} ref={refJudul} tabIndex={-1} className="outline-none">
              {judul}
            </h2>
          </div>
          <button
            type="button"
            className="j-tutup"
            aria-label="Tutup"
            onClick={onTutup}
          >
            <X className="ic" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <div className="j-lembar-isi">{children}</div>
        {sobekan && <p className="j-sobek">{sobekan}</p>}
        {kaki && <div className="j-lembar-kaki">{kaki}</div>}
      </m.aside>
    </>
  );
}
