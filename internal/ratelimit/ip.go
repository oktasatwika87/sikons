package ratelimit

import (
	"crypto/subtle"
	"net/http"
	"net/netip"
	"strings"
)

// IPKlien menentukan alamat IP klien sebuah request, untuk dipakai sebagai
// kunci rate limit.
//
// percayaProxy=false (bawaan): yang dipakai RemoteAddr, alamat lawan bicara
// koneksi TCP. Alamat ini datang dari jaringan, bukan dari isi request, jadi
// tidak bisa dikarang klien.
//
// percayaProxy=true: api berada di belakang Caddy. RemoteAddr selalu alamat
// Caddy, jadi kalau tetap dipakai, semua pengguna berbagi satu kunci. Alamat
// asli diambil dari entri PALING KANAN X-Forwarded-For, yaitu entri yang
// ditulis Caddy sendiri dari koneksi yang dia terima. Entri di sebelah
// kirinya dikirim klien dan bisa diisi apa saja, jadi tidak pernah dipakai.
//
// Middleware RealIP milik chi sengaja tidak dipakai: dia mengambil entri
// paling KIRI (dan juga X-Real-IP / True-Client-IP) tanpa syarat, sehingga
// klien bisa memilih IP-nya sendiri dan lolos dari batas.
//
// Kalau header tidak ada atau entri paling kanannya bukan IP yang sah,
// dipakai RemoteAddr. Entri di kirinya tidak dicoba sebagai gantinya, karena
// entri itu justru yang bisa dipalsukan.
func IPKlien(r *http.Request, percayaProxy bool) string {
	if percayaProxy {
		if ip, ok := ipPalingKanan(r.Header.Values("X-Forwarded-For")); ok {
			return ip
		}
	}
	if ip, ok := normalkanIP(r.RemoteAddr); ok {
		return ip
	}
	// RemoteAddr yang tidak berbentuk IP (misalnya koneksi lewat unix
	// socket) tetap dipakai apa adanya supaya tetap ada kuncinya.
	return r.RemoteAddr
}

// Header yang ditulis web/proxy.ts. Namanya harus sama di kedua tempat.
const (
	HeaderRahasiaWeb = "X-Sikons-Rahasia"
	HeaderIPWeb      = "X-Sikons-Ip"
)

// IPDariWeb membaca IP klien yang dikirim web kalau web dan api ada di hosting
// yang berbeda. Di antara keduanya ada proxy milik hosting yang ikut menambah
// X-Forwarded-For, jadi entri paling kanannya bukan lagi IP pengunjung.
//
// api di susunan itu juga bisa dihubungi langsung tanpa lewat web, makanya IP
// dari header cuma dipakai kalau rahasianya cocok. ok=false berarti pemanggil
// harus menentukan IP dengan cara biasa.
func IPDariWeb(r *http.Request, rahasia string) (ip string, ok bool) {
	if rahasia == "" {
		return "", false
	}
	// Dibandingkan dengan waktu tetap, supaya lamanya balasan tidak
	// membocorkan berapa karakter yang sudah benar.
	kiriman := r.Header.Get(HeaderRahasiaWeb)
	if subtle.ConstantTimeCompare([]byte(kiriman), []byte(rahasia)) != 1 {
		return "", false
	}
	return normalkanIP(strings.TrimSpace(r.Header.Get(HeaderIPWeb)))
}

// ipPalingKanan mengambil entri terakhir X-Forwarded-For. Header ini bisa
// muncul di beberapa baris; menurut aturan HTTP, beberapa baris setara
// dengan satu baris yang digabung koma sesuai urutannya, jadi entri paling
// kanan ada di ujung baris terakhir.
func ipPalingKanan(baris []string) (string, bool) {
	if len(baris) == 0 {
		return "", false
	}
	terakhir := baris[len(baris)-1]
	if i := strings.LastIndexByte(terakhir, ','); i >= 0 {
		terakhir = terakhir[i+1:]
	}
	return normalkanIP(strings.TrimSpace(terakhir))
}

// normalkanIP mengubah teks alamat menjadi bentuk baku IP-nya, dengan atau
// tanpa port ("203.0.113.7", "203.0.113.7:51234", "[2001:db8::1]:443").
//
// IPv4 yang dibungkus IPv6 (::ffff:203.0.113.7) disamakan dengan bentuk
// IPv4-nya, dan zona IPv6 dibuang, supaya satu klien tidak punya dua kunci.
func normalkanIP(s string) (string, bool) {
	if s == "" {
		return "", false
	}
	addr, err := netip.ParseAddr(s)
	if err != nil {
		ap, errPort := netip.ParseAddrPort(s)
		if errPort != nil {
			return "", false
		}
		addr = ap.Addr()
	}
	return addr.Unmap().WithZone("").String(), true
}
