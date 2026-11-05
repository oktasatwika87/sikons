import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

// Nama variabelnya sengaja bukan --font-sans. @theme inline di globals.css
// sudah memetakan --font-sans ke variabel ini; kalau namanya sama, rujukannya
// melingkar dan browser jatuh ke huruf serif bawaan.
const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SIKONS: Sistem Reservasi Konsultasi Dosen",
  description: "Sistem reservasi konsultasi dosen secara online",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} h-full font-sans antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
