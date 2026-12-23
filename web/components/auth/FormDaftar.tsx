"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Isian } from "@/components/agenda/Isian";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { usePindahKalauMasuk } from "@/hooks/usePindahKalauMasuk";
import { apiFetch } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { periksaIsian, pesanTerlaluSering } from "@/lib/auth/galat";
import { registerSchema, type RegisterValues } from "@/lib/auth/schemas";
import { IsianSandi } from "./IsianSandi";
import { LembarAgenda } from "./LembarAgenda";

const KOSONG: RegisterValues = {
  full_name: "",
  identity_number: "",
  email: "",
  password: "",
};

/** Pesan backend ditulis huruf kecil tanpa titik, di sini dirapikan. */
function jadiKalimat(pesan: string): string {
  const teks = pesan.charAt(0).toUpperCase() + pesan.slice(1);
  return teks.endsWith(".") ? teks : `${teks}.`;
}

function pesanGalat(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.is("VALIDATION_ERROR")) return jadiKalimat(err.message);
    if (err.is("TOO_MANY_REQUESTS")) return pesanTerlaluSering(err);
  }
  return "Pendaftaran belum terkirim. Coba lagi.";
}

export function FormDaftar() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [nilai, setNilai] = useState(KOSONG);
  const [pernahKirim, setPernahKirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  // Email atau NIM yang ditolak server karena sudah dipakai.
  const [sudahDipakai, setSudahDipakai] = useState<Partial<RegisterValues>>({});
  const [sibuk, setSibuk] = useState(false);
  usePindahKalauMasuk("/");

  const salah = {
    ...sudahDipakai,
    ...(pernahKirim ? periksaIsian(registerSchema, nilai) : {}),
  };

  const isi = (nama: keyof RegisterValues, teks: string) => {
    setNilai({ ...nilai, [nama]: teks });
    setSudahDipakai({ ...sudahDipakai, [nama]: undefined });
    setGalat(null);
  };

  const fokus = (nama: string) => {
    const el = form.current?.elements.namedItem(nama);
    if (el instanceof HTMLElement) el.focus();
  };

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (sibuk) return;
    setGalat(null);
    setPernahKirim(true);
    const hasil = registerSchema.safeParse(nilai);
    if (!hasil.success) {
      fokus(String(hasil.error.issues[0].path[0]));
      return;
    }

    setSibuk(true);
    try {
      await apiFetch("/auth/register", { method: "POST", body: hasil.data });
      // Backend tidak langsung memasukkan akun baru, jadi lanjut ke /login.
      router.push("/login?terdaftar=1");
    } catch (err) {
      setSibuk(false);
      if (err instanceof ApiError && err.is("EMAIL_TAKEN")) {
        setSudahDipakai({ email: "Email ini sudah terdaftar." });
        fokus("email");
      } else if (err instanceof ApiError && err.is("IDENTITY_NUMBER_TAKEN")) {
        setSudahDipakai({ identity_number: "NIM ini sudah terdaftar." });
        fokus("identity_number");
      } else {
        setGalat(pesanGalat(err));
      }
    }
  };

  return (
    <LembarAgenda
      judul="Daftar"
      kode={["Formulir pendaftaran", "Mahasiswa"]}
      keterangan="Isi sekali, lalu semua konsultasimu tercatat di buku ini."
      sobekan={
        <div className="b-sobek-judul mb-0">
          <b>Dosen?</b>
          <span>Akun dosen disiapkan oleh admin.</span>
        </div>
      }
    >
      <form ref={form} className="f-form" noValidate onSubmit={kirim}>
        {galat && <Spanduk varian="galat">{galat}</Spanduk>}
        <div className="b-dua">
          <Isian label="Nama lengkap" nomor={1} salah={salah.full_name}>
            {(atribut) => (
              <input
                {...atribut}
                className="f-input"
                type="text"
                name="full_name"
                autoComplete="name"
                value={nilai.full_name}
                onChange={(e) => isi("full_name", e.target.value)}
              />
            )}
          </Isian>
          <Isian label="NIM" nomor={2} salah={salah.identity_number}>
            {(atribut) => (
              <input
                {...atribut}
                className="f-input angka"
                type="text"
                name="identity_number"
                autoComplete="off"
                value={nilai.identity_number}
                onChange={(e) => isi("identity_number", e.target.value)}
              />
            )}
          </Isian>
        </div>
        <Isian label="Email" nomor={3} salah={salah.email}>
          {(atribut) => (
            <input
              {...atribut}
              className="f-input"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="nama@kampus.ac.id"
              value={nilai.email}
              onChange={(e) => isi("email", e.target.value)}
            />
          )}
        </Isian>
        <IsianSandi
          nomor={4}
          salah={salah.password}
          bantuan="Minimal 8 karakter."
          name="password"
          autoComplete="new-password"
          value={nilai.password}
          onChange={(e) => isi("password", e.target.value)}
        />
        <Tombol type="submit" penuh sibuk={sibuk} labelSibuk="Menyimpan">
          Buat akun
        </Tombol>
      </form>
      <p className="f-kecil b-tautan">
        Sudah punya akun?{" "}
        <Link className="f-tautan" href="/login">
          Masuk
        </Link>
      </p>
    </LembarAgenda>
  );
}
