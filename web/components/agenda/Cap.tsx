import { bookingStatusLabel, kelasCap } from "@/lib/booking";
import { cn } from "@/lib/utils";

interface CapProps {
  status: string;
  /** Mainkan gerak cap ditekan ke kertas. */
  urut?: boolean;
  besar?: boolean;
  className?: string;
}

/** Status konsultasi dalam bentuk cap miring. */
export function Cap({ status, urut, besar, className }: CapProps) {
  return (
    <span
      className={cn(
        "cap",
        kelasCap(status),
        urut && "urut",
        besar && "j-cap-besar",
        className
      )}
    >
      {bookingStatusLabel(status)}
    </span>
  );
}
