import type { Metadata } from "next";
import { JadwalDosen } from "@/components/lecturer/JadwalDosen";

export const metadata: Metadata = { title: "Jadwal dosen | SIKONS" };

/**
 * /dosen/[id]: jadwal konsultasi satu dosen.
 *
 * [id] adalah UUID dosen. Yang memeriksa bentuknya server: id yang salah
 * dibalas 404 dan tampil sebagai "Dosen tidak ditemukan".
 */
export default async function DosenDetailPage({
  params,
}: PageProps<"/dosen/[id]">) {
  const { id } = await params;
  return <JadwalDosen key={id} lecturerId={id} />;
}
