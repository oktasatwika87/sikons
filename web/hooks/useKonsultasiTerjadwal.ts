import { useQuery } from "@tanstack/react-query";
import { useApiFetch } from "@/hooks/useApiFetch";
import type { BookingListResponse } from "@/lib/api/types";

/**
 * Semua konsultasi berstatus terjadwal milik pengguna, yang terdekat dulu.
 * Isinya termasuk sesi yang sudah lewat tapi belum ditandai dosen.
 */
export function useKonsultasiTerjadwal(aktif = true) {
  const ambil = useApiFetch();
  const saringan = { status: "confirmed", per_page: "100", order: "asc" };
  return useQuery<BookingListResponse>({
    queryKey: ["bookings", saringan],
    queryFn: () =>
      ambil<BookingListResponse>(`/bookings?${new URLSearchParams(saringan)}`),
    enabled: aktif,
  });
}
