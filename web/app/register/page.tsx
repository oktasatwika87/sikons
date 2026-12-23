import type { Metadata } from "next";
import { FormDaftar } from "@/components/auth/FormDaftar";

export const metadata: Metadata = { title: "Daftar" };

export default function RegisterPage() {
  return <FormDaftar />;
}
