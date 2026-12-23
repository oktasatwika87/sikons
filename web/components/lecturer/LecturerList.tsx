"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useApiFetch } from "@/hooks/useApiFetch";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { Lecturer, LecturerListResponse } from "@/lib/api/types";
import { GagalMuat } from "@/components/agenda/GagalMuat";
import { HalamanBuku } from "@/components/agenda/HalamanBuku";
import { Isian } from "@/components/agenda/Isian";
import { KepalaHalaman } from "@/components/agenda/KepalaHalaman";
import { Kerangka } from "@/components/agenda/Kerangka";
import { KosongBuku } from "@/components/agenda/KosongBuku";
import { PindahHalaman } from "@/components/agenda/PindahHalaman";
import { TautanTombol } from "@/components/agenda/TautanTombol";
import { Tombol } from "@/components/agenda/Tombol";
import { DEPARTMENTS } from "@/components/lecturer/departments";
import { inisial } from "@/lib/inisial";

/**
 * Halaman daftar dosen: list + filter + pagination.
 *
 * Sumber kebenaran state filter adalah URL query string
 * (department, q, page). Back button / share link akan kembalikan
 * tampilan yang sama persis: keputusan M5c #3.
 *
 * q disimpan di URL setelah di-debounce (~350ms) supaya tidak spam
 * request ke backend ILIKE `%q%`.
 *
 * Query key convention: ['lecturers', { department, q, page }]: ikut
 * pola RINGKASAN-M5C keputusan #2 untuk konsistensi M5d nanti.
 */
export function LecturerList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const department = searchParams.get("department") ?? "";
  const q = searchParams.get("q") ?? "";
  const pageRaw = searchParams.get("page") ?? "1";
  const page = Math.max(1, Number(pageRaw) || 1);

  // Input q lokal untuk UX mengetik yang responsif; sync ke URL via debounce.
  // Pakai pola "store & compare" yang disarankan React untuk menyinkronkan
  // state lokal dari perubahan eksternal (URL): tanpa setState di dalam
  // useEffect, yang merupakan anti-pattern di React 19.
  const [qInput, setQInput] = useState(q);
  const qDebounced = useDebouncedValue(qInput, 350).trim();

  // Isian cuma ditimpa kalau q di URL berubah dari luar, misalnya tombol Back.
  // Kalau perubahannya dari ketikan sendiri, huruf yang diketik sambil
  // menunggu URL berganti jangan sampai hilang.
  const [lastSyncedQ, setLastSyncedQ] = useState(q);
  if (q !== lastSyncedQ) {
    setLastSyncedQ(q);
    if (q !== qDebounced) setQInput(q);
  }

  // Debounced q -> URL (reset halaman ke 1).
  useEffect(() => {
    if (qDebounced === q) return;
    const params = new URLSearchParams(searchParams.toString());
    if (qDebounced) params.set("q", qDebounced);
    else params.delete("q");
    params.delete("page");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    // deps sengaja hanya qDebounced: perubahan searchParams/router
    // bukan pemicu, melainkan efek dari sini.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDebounced]);

  /** Tulis parameter URL dan trigger re-render. */
  const updateUrl = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleDepartmentChange = (value: string) => {
    updateUrl({ department: value || null, page: null });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    updateUrl({ page: newPage === 1 ? null : String(newPage) });
  };

  // Query: catatan: useApiFetch() aman dipakai untuk endpoint publik karena
  // AuthContext anonymous tidak kirim Authorization header.
  const fetchWithRetry = useApiFetch();
  const query = useQuery<LecturerListResponse>({
    queryKey: ["lecturers", { department, q, page }],
    queryFn: () => {
      const params = new URLSearchParams();
      if (department) params.set("department", department);
      if (q) params.set("q", q);
      if (page > 1) params.set("page", String(page));
      const qs = params.toString();
      return fetchWithRetry<LecturerListResponse>(
        `/lecturers${qs ? `?${qs}` : ""}`
      );
    },
    placeholderData: keepPreviousData,
  });

  const data = query.data;
  const tersaring = q !== "" || department !== "";
  const hapusPencarian = () => updateUrl({ q: null, department: null, page: null });

  return (
    <>
      <KepalaHalaman
        judul="Cari dosen"
        ringkas="Pilih dosen untuk melihat jam yang masih kosong."
      />

      <div className="f-garis mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="w-full sm:w-72">
          <Isian label="Nama dosen">
            {(atribut) => (
              <div className="relative">
                <Search
                  className="ic pointer-events-none absolute top-3 left-0 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  {...atribut}
                  className="f-input pl-8"
                  type="search"
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="Budi Santoso"
                />
              </div>
            )}
          </Isian>
        </div>
        <div className="w-full sm:w-56">
          <Isian label="Jurusan">
            {(atribut) => (
              <div className="relative">
                <select
                  {...atribut}
                  className="f-input cursor-pointer appearance-none pr-8"
                  value={department}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                >
                  <option value="">Semua jurusan</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="ic pointer-events-none absolute top-3 right-0 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
            )}
          </Isian>
        </div>
        <p className="f-kecil angka sm:ml-auto sm:pb-3" aria-live="polite">
          {data && !query.isError && `${data.total} dosen${tersaring ? " cocok" : ""}`}
        </p>
      </div>

      {query.isError ? (
        <GagalMuat onCoba={() => query.refetch()} />
      ) : (
        <HalamanBuku aria-label="Daftar dosen" aria-busy={query.isFetching}>
          {!data ? (
            <BarisMemuat />
          ) : data.lecturers.length > 0 ? (
            <ul>
              {data.lecturers.map((dosen) => (
                <BarisDosen key={dosen.id} dosen={dosen} />
              ))}
            </ul>
          ) : (
            <TidakAda
              q={q}
              department={department}
              page={page}
              onHapus={hapusPencarian}
            />
          )}
          <div className="g-sisa" aria-hidden="true" />
          <div className="g-sisa" aria-hidden="true" />
        </HalamanBuku>
      )}

      {data && !query.isError && (
        <PindahHalaman
          label="Halaman daftar dosen"
          halaman={page}
          totalHalaman={Math.ceil(data.total / data.per_page)}
          onPindah={handlePageChange}
        />
      )}
    </>
  );
}

function BarisDosen({ dosen }: { dosen: Lecturer }) {
  return (
    <li className="k-baris">
      <span className="g-inisial" aria-hidden="true">
        {inisial(dosen.full_name)}
      </span>
      <div>
        <h2 className="k-nama">{dosen.full_name}</h2>
        <p className="f-kecil">
          {[dosen.department, dosen.room].filter(Boolean).join(", ")}
        </p>
      </div>
      <TautanTombol
        varian="garis"
        kecil
        href={`/dosen/${dosen.id}`}
        aria-label={`Lihat jadwal ${dosen.full_name}`}
      >
        Lihat jadwal
      </TautanTombol>
    </li>
  );
}

function BarisMemuat() {
  return [0, 1, 2].map((i) => (
    <div className="k-baris" key={i}>
      <span className="justify-self-center">
        <Kerangka lebar={38} tinggi={38} />
      </span>
      <div className="grid gap-2">
        <Kerangka lebar={200} />
        <Kerangka lebar={140} tinggi={16} />
      </div>
    </div>
  ));
}

interface TidakAdaProps {
  q: string;
  department: string;
  page: number;
  onHapus: () => void;
}

function TidakAda({ q, department, page, onHapus }: TidakAdaProps) {
  // Nomor halaman di URL bisa saja melewati halaman terakhir.
  if (page > 1) {
    return (
      <KosongBuku
        judul="Halaman ini kosong"
        aksi={
          <Tombol varian="tenang" kecil className="mt-3" onClick={onHapus}>
            Lihat semua dosen
          </Tombol>
        }
      >
        Tidak ada dosen di halaman {page}.
      </KosongBuku>
    );
  }
  if (!q && !department) {
    return (
      <KosongBuku judul="Belum ada dosen">
        Dosen akan muncul di sini setelah akunnya disiapkan admin.
      </KosongBuku>
    );
  }
  return (
    <KosongBuku
      judul={
        q ? `Tidak ada dosen bernama “${q}”` : "Belum ada dosen di jurusan ini"
      }
      aksi={
        <Tombol varian="tenang" kecil className="mt-3" onClick={onHapus}>
          Hapus pencarian
        </Tombol>
      }
    >
      Periksa ejaan nama, atau cari di semua jurusan.
    </KosongBuku>
  );
}
