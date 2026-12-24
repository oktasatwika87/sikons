package server

import (
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/oktasatwika87/sikons/internal/httpx"
	"github.com/oktasatwika87/sikons/internal/ratelimit"
)

// Batas rate limit per IP klien untuk endpoint auth yang terbuka untuk umum.
// Ubah angkanya di sini saja: router dan test membaca konstanta yang sama.
//
//   - login 10 per menit: cukup untuk orang yang salah ketik password
//     beberapa kali, terlalu sedikit untuk menebak password.
//   - register 5 per 10 menit: satu orang cukup mendaftar sekali; batas
//     ketat menahan pembuatan akun massal.
//   - refresh 30 per menit: dipanggil frontend setiap halaman dimuat ulang
//     dan menjelang access token habis, jadi batasnya paling longgar.
//
// Satu IP bisa dipakai banyak orang sekaligus (NAT kampus, wifi asrama).
// Kalau keluhan "terlalu banyak percobaan" muncul dari satu jaringan,
// angka di sini yang dinaikkan.
const (
	batasLoginJumlah     = 10
	batasLoginJendela    = time.Minute
	batasRegisterJumlah  = 5
	batasRegisterJendela = 10 * time.Minute
	batasRefreshJumlah   = 30
	batasRefreshJendela  = time.Minute
)

// batasiPerIP menolak request dengan 429 kalau IP klien sudah melewati
// batas limiter l. Bentuknya sama dengan requireRole: fungsi yang
// mengembalikan middleware, supaya tiap rute bisa memakai limiter-nya
// sendiri lewat r.With(...).
func (s *Server) batasiPerIP(l *ratelimit.Limiter) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ip, dariWeb := ratelimit.IPDariWeb(r, s.cfg.ProxySecret)
			if !dariWeb {
				ip = ratelimit.IPKlien(r, s.cfg.TrustProxyHeaders)
			}
			ok, tunggu := l.Izinkan(ip)
			if ok {
				next.ServeHTTP(w, r)
				return
			}

			// Detik bulat, dibulatkan ke atas: dibulatkan ke bawah, klien
			// yang patuh akan mencoba sedikit terlalu cepat lalu ditolak lagi.
			detik := int(math.Ceil(tunggu.Seconds()))
			if detik < 1 {
				detik = 1
			}
			w.Header().Set("Retry-After", strconv.Itoa(detik))

			s.log.Warn("rate limit terlampaui",
				"path", r.URL.Path,
				"ip", ip,
				"retry_after", detik,
			)
			// Lama tunggu juga ditaruh di details. Di development frontend
			// dan api beda origin, dan browser menyembunyikan header
			// Retry-After dari JavaScript lintas origin; body selalu terbaca.
			httpx.Error(w, http.StatusTooManyRequests, httpx.CodeTooManyRequests,
				"Terlalu banyak percobaan, coba lagi beberapa saat lagi",
				map[string]any{"retry_after_seconds": detik})
		})
	}
}
