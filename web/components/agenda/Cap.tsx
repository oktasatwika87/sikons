import type { CSSProperties } from "react";
import { bookingStatusLabel, kelasCap } from "@/lib/booking";
import { cn } from "@/lib/utils";

interface CapProps {
  status: string;
  /** Mainkan gerak cap ditekan ke kertas. */
  urut?: boolean;
  /** Jeda sebelum gerak capnya mulai, dalam milidetik. */
  tunda?: number;
  besar?: boolean;
  className?: string;
}

/** Status konsultasi dalam bentuk cap miring. */
export function Cap({ status, urut, tunda, besar, className }: CapProps) {
  const gaya =
    tunda === undefined
      ? undefined
      : ({ "--tunda": `${tunda}ms` } as CSSProperties);
  return (
    <span
      className={cn(
        "cap",
        kelasCap(status),
        urut && "urut",
        besar && "j-cap-besar",
        className
      )}
      style={gaya}
    >
      {bookingStatusLabel(status)}
    </span>
  );
}
