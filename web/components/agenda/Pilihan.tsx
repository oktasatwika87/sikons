import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Select bawaan peramban dengan panah sendiri. */
export function Pilihan({ className, ...sisa }: ComponentProps<"select">) {
  return (
    <span className="t-pilih">
      <select {...sisa} className={cn("f-input", className)} />
      <ChevronDown className="ic" strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
