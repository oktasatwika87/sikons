import type { Metadata, Viewport } from "next";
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
  // Gambar pratinjau tautan butuh alamat lengkap, jadi domainnya harus
  // diketahui waktu build.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ),
  title: { default: "SIKONS", template: "%s | SIKONS" },
  description: "Reservasi konsultasi dosen tanpa bentrok jadwal.",
};

export const viewport: Viewport = { themeColor: "#F3F4F1" };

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
