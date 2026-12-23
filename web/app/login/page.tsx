import type { Metadata } from "next";
import { FormMasuk } from "@/components/auth/FormMasuk";
import { tujuanSetelahMasuk } from "@/lib/auth/tujuan";

export const metadata: Metadata = { title: "Masuk | SIKONS" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, terdaftar, sesi } = await searchParams;
  return (
    <FormMasuk
      tujuan={tujuanSetelahMasuk(next)}
      terdaftar={terdaftar === "1"}
      sesiBerakhir={sesi === "berakhir"}
    />
  );
}
