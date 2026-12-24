"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Isian } from "@/components/agenda/Isian";
import { Spanduk } from "@/components/agenda/Spanduk";
import { Tombol } from "@/components/agenda/Tombol";
import { usePindahKalauMasuk } from "@/hooks/usePindahKalauMasuk";
import { ApiError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthContext";
import { periksaIsian, pesanTerlaluSering } from "@/lib/auth/galat";
import { loginSchema } from "@/lib/auth/schemas";
import { AKUN_DEMO } from "@/lib/demo";
import { IsianSandi } from "./IsianSandi";
import { LembarAgenda } from "./LembarAgenda";

interface FormMasukProps {
  tujuan: string;
  /** True kalau baru saja selesai mendaftar. */
  terdaftar?: boolean;
  /** True kalau dilempar ke sini karena sesinya habis. */
  sesiBerakhir?: boolean;
}

function pesanGalat(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.is("INVALID_CREDENTIALS")) return "Email atau kata sandi salah.";
    if (err.is("ACCOUNT_INACTIVE")) return "Akun ini dinonaktifkan.";
    if (err.is("TOO_MANY_REQUESTS")) return pesanTerlaluSering(err);
  }
  return "Belum bisa masuk. Periksa koneksi lalu coba lagi.";
}

export function FormMasuk({
  tujuan,
  terdaftar = false,
  sesiBerakhir = false,
}: FormMasukProps) {
  const { login } = useAuth();
  const form = useRef<HTMLFormElement>(null);
  const [nilai, setNilai] = useState({ email: "", password: "" });
  const [pernahKirim, setPernahKirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  usePindahKalauMasuk(tujuan);

  const salah = pernahKirim ? periksaIsian(loginSchema, nilai) : {};

  const isi = (perubahan: Partial<typeof nilai>) => {
    setNilai({ ...nilai, ...perubahan });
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
    const pertama = Object.keys(periksaIsian(loginSchema, nilai))[0];
    if (pertama) {
      fokus(pertama);
      return;
    }

    setSibuk(true);
    try {
      await login(nilai.email.trim(), nilai.password);
      // Tombol dibiarkan sibuk sampai halamannya pindah.
    } catch (err) {
      setGalat(pesanGalat(err));
      setSibuk(false);
    }
  };

  const pakaiDemo = (akun: (typeof AKUN_DEMO)[number]) => {
    isi({ email: akun.email, password: akun.sandi });
    setPernahKirim(false);
    fokus("kirim");
  };

  return (
    <LembarAgenda
      judul="Masuk"
      kode={["Lembar masuk", "Hal. 1"]}
      keterangan="Lihat jam kosong dosen dan pesan langsung, tanpa menunggu balasan."
      sobekan={
        <>
          <div className="b-sobek-judul">
            <b>Akun demo</b>
            <span>Hanya mengisi formulir</span>
          </div>
          <div className="b-tombol-demo">
            {AKUN_DEMO.map((akun) => (
              <button
                key={akun.peran}
                type="button"
                className="b-demo"
                onClick={() => pakaiDemo(akun)}
              >
                <b>{akun.peran}</b>
                <span>{akun.email}</span>
              </button>
            ))}
          </div>
          <p className="f-kecil mt-3">
            Data demo kembali ke awal setiap hari sekitar pukul 03:00 WIB.
          </p>
        </>
      }
    >
      <form ref={form} className="f-form" noValidate onSubmit={kirim}>
        {terdaftar && !galat && (
          <Spanduk varian="ok">
            Pendaftaran berhasil. Silakan masuk dengan akun barumu.
          </Spanduk>
        )}
        {sesiBerakhir && !galat && (
          <Spanduk varian="info">
            Sesi kamu sudah berakhir. Masuk lagi untuk melanjutkan.
          </Spanduk>
        )}
        {galat && <Spanduk varian="galat">{galat}</Spanduk>}
        <Isian label="Email" nomor={1} salah={salah.email}>
          {(atribut) => (
            <input
              {...atribut}
              className="f-input"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="nama@kampus.ac.id"
              value={nilai.email}
              onChange={(e) => isi({ email: e.target.value })}
            />
          )}
        </Isian>
        <IsianSandi
          nomor={2}
          salah={salah.password}
          name="password"
          autoComplete="current-password"
          value={nilai.password}
          onChange={(e) => isi({ password: e.target.value })}
        />
        <Tombol
          type="submit"
          name="kirim"
          penuh
          sibuk={sibuk}
          labelSibuk="Memeriksa"
        >
          Masuk
        </Tombol>
      </form>
      <p className="f-kecil b-tautan">
        Belum punya akun?{" "}
        <Link className="f-tautan" href="/register">
          Daftar sebagai mahasiswa
        </Link>
      </p>
    </LembarAgenda>
  );
}
