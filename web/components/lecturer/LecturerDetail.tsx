"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useApiFetch } from "@/hooks/useApiFetch";
import { BookingDialog } from "@/components/booking/BookingDialog";
import type {
  Lecturer,
  LecturerSlotsResponse,
  Slot,
} from "@/lib/api/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  formatJakartaShortDate,
  formatTimeRange,
  formatWeekRangeLabel,
  groupSlotsByJakartaDate,
  isBeforeThisWeekJakarta,
  weekDayHeaders,
  weekRangeJakarta,
} from "@/lib/date";

/**
 * Halaman detail dosen: info + kalender slot mingguan read-only.
 *
 * Kalender:
 *  - Default minggu berjalan (Senin-Minggu Asia/Jakarta).
 *  - Tombol "Sebelumnya" dinonaktifkan kalau minggu sebelumnya seluruhnya
 *    sudah lewat (lihat isBeforeThisWeekJakarta), artinya mati di minggu
 *    berjalan.
 *  - Klik slot open membuka BookingDialog.
 *  - SLOT_ALREADY_BOOKED error ditangani dengan banner yang muncul setelah dialog tertutup.
 *
 * Format waktu SELALU lewat lib/date: tidak ada Date.toLocaleString
 * polos di sini.
 */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function LecturerDetail({ lecturerId }: { lecturerId: string }) {
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const fetchWithRetry = useApiFetch();

  const lecturerQuery = useQuery<Lecturer>({
    queryKey: ["lecturer", lecturerId],
    queryFn: () => fetchWithRetry<Lecturer>(`/lecturers/${lecturerId}`),
  });

  // Hitung from/to dari weekAnchor lewat helper: konsisten dengan label
  // minggu dan header kolom kalender.
  const { from: weekFrom, to: weekTo } = weekRangeJakarta(weekAnchor);

  // Yang dicek minggu SEBELUMNYA, bukan minggu yang sedang tampil. Di minggu
  // berjalan, minggu lalu sudah lewat semua, jadi tombol harus mati di sini.
  const prevWeekIsPast = isBeforeThisWeekJakarta(
    new Date(weekAnchor.getTime() - WEEK_MS)
  );

  const slotsQuery = useQuery<LecturerSlotsResponse>({
    queryKey: [
      "lecturer",
      lecturerId,
      "slots",
      { from: weekFrom.toISOString(), to: weekTo.toISOString() },
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      params.set("from", weekFrom.toISOString());
      params.set("to", weekTo.toISOString());
      return fetchWithRetry<LecturerSlotsResponse>(
        `/lecturers/${lecturerId}/slots?${params.toString()}`
      );
    },
    placeholderData: keepPreviousData,
    enabled: !!lecturerQuery.data,
  });

  // Geser pakai milidetik, bukan setDate(): setDate ikut zona browser, dan di
  // zona yang punya DST hasilnya bisa meleset satu jam melewati batas Senin WIB.
  const handlePrevWeek = () => {
    if (prevWeekIsPast) return;
    setWeekAnchor(new Date(weekAnchor.getTime() - WEEK_MS));
  };

  const handleNextWeek = () => {
    setWeekAnchor(new Date(weekAnchor.getTime() + WEEK_MS));
  };

  const handleThisWeek = () => setWeekAnchor(new Date());

  const handleSlotClick = (slot: Slot) => {
    if (slot.status === "open") {
      setSelectedSlot(slot);
    }
  };

  // Callback dari BookingDialog saat dialog ditutup dengan error already_booked.
  const handleBookingError = (message: string) => {
    setBookingError(message);
    setSelectedSlot(null);
  };

  // Reset error saat banner di-dismiss.
  const handleDismissError = () => {
    setBookingError(null);
  };

  if (lecturerQuery.isError) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-8">
        <div className="rounded-lg border border-destructive bg-destructive-muted px-4 py-6 text-center text-sm text-destructive">
          {lecturerQuery.error instanceof Error
            ? lecturerQuery.error.message
            : "Gagal memuat data dosen."}
        </div>
      </div>
    );
  }

  const lecturer = lecturerQuery.data;
  const headers = weekDayHeaders(weekAnchor);
  const slotsByDate = slotsQuery.data
    ? groupSlotsByJakartaDate(slotsQuery.data.slots)
    : new Map<string, LecturerSlotsResponse["slots"]>();
  const prevDisabled = prevWeekIsPast || slotsQuery.isFetching;

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      {/* Banner untuk error SLOT_ALREADY_BOOKED */}
      {bookingError && (
        <div
          className="mb-4 flex items-center justify-between rounded-lg border border-destructive bg-destructive-muted px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          <span>{bookingError}</span>
          <button
            type="button"
            onClick={handleDismissError}
            className="ml-4 shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"
            aria-label="Tutup"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      )}

      <header className="mb-6">
        {lecturer ? (
          <>
            <h1 className="text-2xl/[30px] font-extrabold md:text-3xl/9">{lecturer.full_name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {lecturer.department}
              {lecturer.room ? ` · ${lecturer.room}` : ""}
            </p>
            {lecturer.bio && (
              <p className="mt-3 text-sm">{lecturer.bio}</p>
            )}
          </>
        ) : (
          <div className="space-y-2">
            <div className="h-7 w-48 animate-pulse rounded bg-muted" />
            <div className="h-4 w-64 animate-pulse rounded bg-muted" />
          </div>
        )}
      </header>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base tabular-nums">
              {formatWeekRangeLabel(weekAnchor)}
            </CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevWeek}
                disabled={prevDisabled}
                type="button"
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleThisWeek}
                disabled={slotsQuery.isFetching}
                type="button"
              >
                Minggu ini
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNextWeek}
                disabled={slotsQuery.isFetching}
                type="button"
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {slotsQuery.isError ? (
            <p className="py-6 text-center text-sm text-destructive">
              Gagal memuat jadwal dosen.
            </p>
          ) : (
            <>
              {/* Desktop: grid 7 kolom */}
              <div className="hidden grid-cols-7 gap-3 md:grid">
                {headers.map((day) => {
                  const slots = slotsByDate.get(day.key) ?? [];
                  return (
                    <div
                      key={day.key}
                      className="rounded-lg border border-border bg-background"
                    >
                      <div className="border-b border-border px-3 py-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          {day.label}
                        </p>
                        <p className="text-sm font-medium tabular-nums">
                          {formatJakartaShortDate(day.date)}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1 p-2">
                        {slots.length === 0 ? (
                          <p className="px-1 py-3 text-center text-xs text-muted-foreground">
                            {slotsQuery.isLoading ? "Memuat…" : "Tidak ada slot"}
                          </p>
                        ) : (
                          slots.map((slot) => {
                            const isBooked = slot.status === "booked";
                            // Jam harus satu baris. Grid 7 kolom membuat tombol
                            // cuma ~70px di lebar 768 dan ~106px mulai 1024,
                            // padahal "09:00 - 09:30" pada 15px butuh ~96px.
                            // Karena itu padding horizontalnya tipis dan ukuran
                            // huruf turun di layar yang lebih sempit:
                            //   768-879px:  10px tanpa padding horizontal
                            //   880-1023px: 12px (text-xs)
                            //   1024px ke atas: text-jam (15px)
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={isBooked}
                                onClick={() => handleSlotClick(slot)}
                                title={
                                  isBooked
                                    ? "Slot sudah dipesan"
                                    : "Klik untuk memesan"
                                }
                                className={
                                  "rounded-md border px-0 py-1.5 text-center text-[0.625rem] font-semibold whitespace-nowrap tabular-nums transition-colors min-[55rem]:px-0.5 min-[55rem]:text-xs lg:text-jam " +
                                  (isBooked
                                    ? "cursor-not-allowed border-border bg-muted text-muted-foreground line-through"
                                    : "border-border bg-card hover:border-primary/40 hover:bg-primary/5 cursor-pointer")
                                }
                              >
                                {formatTimeRange(slot.start_at, slot.end_at)}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile: daftar vertikal per hari */}
              <div className="space-y-3 md:hidden">
                {headers.map((day) => {
                  const slots = slotsByDate.get(day.key) ?? [];
                  if (slots.length === 0 && !slotsQuery.isLoading) {
                    return null; // Collapse hari tanpa slot
                  }
                  return (
                    <div key={day.key} className="rounded-lg border border-border bg-background">
                      <div className="flex items-center justify-between border-b border-border px-3 py-2">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">
                            {day.label}
                          </p>
                          <p className="text-sm font-medium tabular-nums">
                            {formatJakartaShortDate(day.date)}
                          </p>
                        </div>
                        {slots.length > 0 && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                            {slots.length} slot
                          </span>
                        )}
                      </div>
                      {slots.length === 0 ? (
                        <p className="px-3 py-3 text-center text-xs text-muted-foreground">
                          {slotsQuery.isLoading ? "Memuat…" : "Tidak ada slot"}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2 p-2">
                          {slots.map((slot) => {
                            const isBooked = slot.status === "booked";
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={isBooked}
                                onClick={() => handleSlotClick(slot)}
                                className={
                                  "rounded-md border px-3 py-2 text-jam whitespace-nowrap tabular-nums transition-colors min-h-[44px] " +
                                  (isBooked
                                    ? "cursor-not-allowed border-border bg-muted text-muted-foreground line-through"
                                    : "border-border bg-card hover:border-primary/40 hover:bg-primary/5 cursor-pointer")
                                }
                              >
                                {formatTimeRange(slot.start_at, slot.end_at)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {lecturer && selectedSlot && (
        <BookingDialog
          open={!!selectedSlot}
          onOpenChange={(open) => {
            if (!open) setSelectedSlot(null);
          }}
          slot={selectedSlot}
          lecturerId={lecturerId}
          lecturerName={lecturer.full_name}
          onAlreadyBookedError={handleBookingError}
        />
      )}
    </div>
  );
}
