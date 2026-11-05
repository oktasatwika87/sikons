import type { NextConfig } from "next";

/**
 * Header keamanan untuk SEMUA path yang dilayani Next (halaman, aset
 * statis, halaman 404).
 *
 * - X-Frame-Options DENY dan CSP frame-ancestors 'none': halaman SIKONS
 *   tidak boleh dimuat di dalam iframe situs lain. Tanpa ini, situs jahat
 *   bisa menumpuk tombol "Pesan" atau "Batalkan" di bawah elemen samaran
 *   dan memancing klik (clickjacking). Dua-duanya dipasang karena browser
 *   lama hanya mengenal X-Frame-Options.
 * - X-Content-Type-Options nosniff: browser wajib menuruti Content-Type,
 *   tidak menebak sendiri berdasarkan isi file.
 * - Referrer-Policy strict-origin-when-cross-origin: ke situs lain hanya
 *   origin yang terkirim, bukan path lengkap seperti /dosen/<uuid>.
 *
 * CSP penuh (script-src dan kawan-kawan) sengaja ditunda: Next menyisipkan
 * script inline, jadi CSP yang ketat butuh nonce per request lewat
 * middleware. HSTS dipasang di Caddy, bukan di sini, karena hanya proxy
 * yang tahu koneksi ke pengguna memakai HTTPS.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  // Next 16.3 menulis dua file panduan tambahan ke folder web/ setiap kali
  // `next dev` jalan. Dimatikan supaya working tree tetap bersih dan file itu
  // tidak ikut ter-commit tanpa sengaja di mesin lain.
  agentRules: false,

  // Build menghasilkan .next/standalone: server.js ditambah modul yang
  // dipakai saat runtime. web/Dockerfile menyalin folder itu saja ke image
  // akhir, jadi image tidak membawa node_modules lengkap.
  //
  // Sengaja tanpa syarat (bukan hanya saat build Docker), supaya
  // `npm run build` di CI menguji build yang sama dengan yang masuk image.
  // `next start` (dipakai `make e2e` dan Playwright) tetap melayani
  // halaman dari .next seperti biasa, hanya mencetak peringatan bahwa mode
  // standalone sebaiknya dijalankan lewat server.js.
  output: "standalone",

  async headers() {
    return [
      {
        // "/:path*" juga cocok dengan "/" (nol segmen).
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
