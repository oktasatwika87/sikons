import { cn } from "@/lib/utils";

const GORESAN = [
  "M3 21c4-9 9-15 12-14 3 1-2 13 1 14 3 1 7-11 10-11 2 0 0 9 3 9 4 0 6-10 9-10 2 0 1 7 4 7 4 0 9-6 13-6 3 0 4 3 12-2",
  "M4 22c6-12 10-16 13-15 4 2-4 12 0 13 5 1 9-14 13-13 3 1-1 10 3 10 5 0 7-9 11-9 3 0 2 6 6 6 5 0 10-5 22-9",
  "M5 20c3-8 8-13 11-12 3 1-3 11 1 12 4 1 8-12 11-11 2 1-1 9 3 9 5 0 6-11 10-11 2 0 1 8 5 8 5 0 8-4 24-7",
];

function pilihGoresan(kunci: string): string {
  let jumlah = 0;
  for (let i = 0; i < kunci.length; i++) jumlah += kunci.charCodeAt(i);
  return GORESAN[jumlah % GORESAN.length];
}

interface ParafProps {
  /** Kunci yang sama selalu dapat bentuk paraf yang sama, misalnya id konsultasi. */
  kunci: string;
  label: string;
  /** Mainkan gerak paraf sedang ditulis. */
  tulis?: boolean;
  className?: string;
}

/** Paraf dosen, tanda konsultasi sudah selesai. */
export function Paraf({ kunci, label, tulis, className }: ParafProps) {
  return (
    <svg
      className={cn("paraf", tulis && "tulis", className)}
      viewBox="0 0 76 30"
      role="img"
      aria-label={label}
    >
      <path pathLength="100" d={pilihGoresan(kunci)} />
    </svg>
  );
}
