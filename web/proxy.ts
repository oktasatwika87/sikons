import { NextResponse, type NextRequest } from "next/server";

/**
 * Meneruskan /api/* ke server api kalau web dan api ada di hosting yang
 * berbeda (web di Vercel, api di Render).
 *
 * Browser tetap cuma bicara dengan satu alamat, jadi cookie refresh
 * (SameSite=Strict, Path=/api/v1/auth) jalan tanpa CORS. Path-nya diteruskan
 * apa adanya.
 *
 * IP pengunjung dikirim lewat header sendiri bersama rahasia PROXY_SECRET,
 * karena api butuh IP itu untuk membatasi percobaan masuk. Nama header-nya
 * sama dengan yang ada di internal/ratelimit/ip.go.
 *
 * API_ORIGIN kosong berarti tidak ada yang diteruskan. Itu keadaan di lokal
 * dan di satu server dengan Caddy.
 */
export function proxy(request: NextRequest) {
  const asal = process.env.API_ORIGIN;
  if (!asal) return NextResponse.next();

  const tujuan = new URL(
    request.nextUrl.pathname + request.nextUrl.search,
    asal
  );

  const headers = new Headers(request.headers);
  // Kiriman browser dengan nama yang sama dibuang dulu.
  headers.delete("x-sikons-rahasia");
  headers.delete("x-sikons-ip");

  // x-real-ip ditulis Vercel, tidak bisa diisi pengunjung.
  const rahasia = process.env.PROXY_SECRET;
  const ip = request.headers.get("x-real-ip");
  if (rahasia && ip) {
    headers.set("x-sikons-rahasia", rahasia);
    headers.set("x-sikons-ip", ip);
  }

  return NextResponse.rewrite(tujuan, { request: { headers } });
}

export const config = { matcher: "/api/:path*" };
