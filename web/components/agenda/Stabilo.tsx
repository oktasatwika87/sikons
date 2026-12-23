import type { CSSProperties, ReactNode } from "react";

interface StabiloProps {
  children: ReactNode;
  /** Jeda sebelum stabilo disapukan, dalam milidetik. */
  tunda?: number;
}

/** Sapuan stabilo untuk sesuatu yang baru saja berubah. */
export function Stabilo({ children, tunda }: StabiloProps) {
  const gaya =
    tunda === undefined
      ? undefined
      : ({ "--tunda": `${tunda}ms` } as CSSProperties);
  return (
    <span className="stb" style={gaya}>
      {children}
    </span>
  );
}
