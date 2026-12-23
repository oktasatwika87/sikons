"use client";

import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useFokusTerkurung } from "@/hooks/useFokusTerkurung";

interface IsiDialogProps {
  onTutup: () => void;
  peran?: "alertdialog" | "dialog";
  judul: string;
  deskripsi?: ReactNode;
  kaki?: ReactNode;
  children?: ReactNode;
}

interface DialogProps extends IsiDialogProps {
  buka: boolean;
}

/** Dialog di tengah layar, misalnya untuk meminta kepastian. */
export function Dialog({ buka, ...isi }: DialogProps) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>{buka && <IsiDialog key="dialog" {...isi} />}</AnimatePresence>,
    document.body
  );
}

function IsiDialog({
  onTutup,
  peran = "alertdialog",
  judul,
  deskripsi,
  kaki,
  children,
}: IsiDialogProps) {
  const id = useId();
  const wadah = useRef<HTMLDivElement>(null);
  const refJudul = useRef<HTMLHeadingElement>(null);
  useFokusTerkurung(wadah, refJudul, onTutup);

  return (
    <m.div
      className="g-lapis"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      transition={{ duration: 0.22 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup();
      }}
    >
      <m.div
        ref={wadah}
        className="g-dialog"
        role={peran}
        aria-modal="true"
        aria-labelledby={`${id}-judul`}
        aria-describedby={deskripsi ? `${id}-isi` : undefined}
        tabIndex={-1}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{
          opacity: 0,
          y: 8,
          scale: 0.98,
          transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
        }}
        transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
      >
        <h2 id={`${id}-judul`} ref={refJudul} tabIndex={-1} className="outline-none">
          {judul}
        </h2>
        {deskripsi && <p id={`${id}-isi`}>{deskripsi}</p>}
        {children}
        {kaki && <div className="g-dialog-kaki">{kaki}</div>}
      </m.div>
    </m.div>
  );
}
