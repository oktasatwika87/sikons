import { useCallback, useSyncExternalStore } from "react";

/** True selama media query cocok. Di server nilainya selalu false. */
export function useMediaQuery(query: string): boolean {
  const langganan = useCallback(
    (berubah: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", berubah);
      return () => media.removeEventListener("change", berubah);
    },
    [query]
  );
  return useSyncExternalStore(
    langganan,
    () => window.matchMedia(query).matches,
    () => false
  );
}
