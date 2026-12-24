package server

import (
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/oktasatwika87/sikons/internal/config"
	"github.com/oktasatwika87/sikons/internal/ratelimit"
)

// Test di file ini memakai router asli (s.Routes()) tapi TIDAK butuh
// database. Body yang dikirim sengaja rusak, dan refresh dikirim tanpa
// cookie, sehingga handler menolak request (400 atau 401) sebelum menyentuh
// auth.Service. Yang diuji hanya satu hal: limiter meloloskan request ke
// handler, atau menolaknya dengan 429.

// jamUji adalah jam palsu: waktu hanya bergerak lewat Maju.
type jamUji struct {
	mu sync.Mutex
	t  time.Time
}

func (j *jamUji) Now() time.Time {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.t
}

func (j *jamUji) Maju(d time.Duration) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.t = j.t.Add(d)
}

func serverBatas(t *testing.T, percayaProxy bool) (http.Handler, *jamUji) {
	t.Helper()
	jam := &jamUji{t: time.Date(2026, 9, 14, 8, 0, 0, 0, time.UTC)}
	s := New(config.Config{Env: "test", TrustProxyHeaders: percayaProxy}, Deps{
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Jam: jam,
	})
	return s.Routes(), jam
}

func kirimAuth(h http.Handler, path, remoteAddr string, header map[string]string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(http.MethodPost, path, strings.NewReader("bukan json"))
	r.RemoteAddr = remoteAddr
	for k, v := range header {
		r.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, r)
	return rec
}

// habiskanJatah mengirim tepat `jumlah` request dan memastikan tidak satu
// pun ditolak limiter.
func habiskanJatah(t *testing.T, h http.Handler, path, remoteAddr string, jumlah int) {
	t.Helper()
	for i := 1; i <= jumlah; i++ {
		if rec := kirimAuth(h, path, remoteAddr, nil); rec.Code == http.StatusTooManyRequests {
			t.Fatalf("%s: request ke-%d sudah 429, padahal batasnya %d", path, i, jumlah)
		}
	}
}

var endpointTerbatas = []struct {
	path    string
	jumlah  int
	jendela time.Duration
}{
	{"/api/v1/auth/login", batasLoginJumlah, batasLoginJendela},
	{"/api/v1/auth/register", batasRegisterJumlah, batasRegisterJendela},
	{"/api/v1/auth/refresh", batasRefreshJumlah, batasRefreshJendela},
}

func TestRateLimit_BatasTepatPerEndpoint(t *testing.T) {
	for _, e := range endpointTerbatas {
		t.Run(e.path, func(t *testing.T) {
			h, _ := serverBatas(t, false)

			habiskanJatah(t, h, e.path, "198.51.100.9:5555", e.jumlah)

			rec := kirimAuth(h, e.path, "198.51.100.9:5555", nil)
			if rec.Code != http.StatusTooManyRequests {
				t.Fatalf("request ke-%d: status = %d, mau 429", e.jumlah+1, rec.Code)
			}

			// Semua request terjadi di detik yang sama, jadi tempat pertama
			// baru kosong satu jendela penuh kemudian.
			mauDetik := int(e.jendela.Seconds())
			if got := rec.Header().Get("Retry-After"); got != strconv.Itoa(mauDetik) {
				t.Errorf("Retry-After = %q, mau %q", got, strconv.Itoa(mauDetik))
			}
			if ct := rec.Header().Get("Content-Type"); ct != "application/json; charset=utf-8" {
				t.Errorf("Content-Type = %q", ct)
			}

			var body struct {
				Error struct {
					Code    string         `json:"code"`
					Message string         `json:"message"`
					Details map[string]any `json:"details"`
				} `json:"error"`
			}
			if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
				t.Fatalf("body bukan JSON: %v", err)
			}
			if body.Error.Code != "TOO_MANY_REQUESTS" {
				t.Errorf("code = %q, mau TOO_MANY_REQUESTS", body.Error.Code)
			}
			if body.Error.Message == "" {
				t.Error("message kosong")
			}
			// JSON angka terbaca sebagai float64.
			if got, _ := body.Error.Details["retry_after_seconds"].(float64); int(got) != mauDetik {
				t.Errorf("details.retry_after_seconds = %v, mau %d", body.Error.Details["retry_after_seconds"], mauDetik)
			}
		})
	}
}

func TestRateLimit_ResetSetelahJendelaLewat(t *testing.T) {
	for _, e := range endpointTerbatas {
		t.Run(e.path, func(t *testing.T) {
			h, jam := serverBatas(t, false)
			habiskanJatah(t, h, e.path, "198.51.100.9:5555", e.jumlah)

			// Satu detik sebelum jendela habis: masih ditolak, dan
			// Retry-After tinggal 1.
			jam.Maju(e.jendela - time.Second)
			rec := kirimAuth(h, e.path, "198.51.100.9:5555", nil)
			if rec.Code != http.StatusTooManyRequests {
				t.Fatalf("sebelum jendela habis: status = %d, mau 429", rec.Code)
			}
			if got := rec.Header().Get("Retry-After"); got != "1" {
				t.Errorf("Retry-After = %q, mau \"1\"", got)
			}

			// Jendela lewat: jatahnya utuh lagi.
			jam.Maju(time.Second)
			habiskanJatah(t, h, e.path, "198.51.100.9:5555", e.jumlah)
			if rec := kirimAuth(h, e.path, "198.51.100.9:5555", nil); rec.Code != http.StatusTooManyRequests {
				t.Fatalf("setelah reset, request ke-%d: status = %d, mau 429", e.jumlah+1, rec.Code)
			}
		})
	}
}

func TestRateLimit_IPBerbedaTerpisah(t *testing.T) {
	h, _ := serverBatas(t, false)
	const path = "/api/v1/auth/login"

	habiskanJatah(t, h, path, "198.51.100.9:5555", batasLoginJumlah)

	if rec := kirimAuth(h, path, "198.51.100.10:5555", nil); rec.Code == http.StatusTooManyRequests {
		t.Fatal("IP lain ikut terkena batas IP pertama")
	}
	// Port berbeda tetap IP yang sama: koneksi baru tidak memberi jatah baru.
	if rec := kirimAuth(h, path, "198.51.100.9:6000", nil); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("IP sama dengan port lain: status = %d, mau 429", rec.Code)
	}
}

func TestRateLimit_EndpointTidakBerbagiJatah(t *testing.T) {
	h, _ := serverBatas(t, false)

	habiskanJatah(t, h, "/api/v1/auth/login", "198.51.100.9:5555", batasLoginJumlah)
	if rec := kirimAuth(h, "/api/v1/auth/login", "198.51.100.9:5555", nil); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("login: status = %d, mau 429", rec.Code)
	}

	for _, path := range []string{"/api/v1/auth/register", "/api/v1/auth/refresh"} {
		if rec := kirimAuth(h, path, "198.51.100.9:5555", nil); rec.Code == http.StatusTooManyRequests {
			t.Errorf("%s ikut 429 karena jatah login habis", path)
		}
	}
}

// Tanpa TRUST_PROXY_HEADERS, header yang biasa dipakai untuk menyebut IP
// klien harus diabaikan seluruhnya. Kalau middleware.RealIP terpasang lagi
// di router, test ini gagal: setiap request akan tampak datang dari IP baru.
func TestRateLimit_HeaderProxyDiabaikanSaatTidakDipercaya(t *testing.T) {
	h, _ := serverBatas(t, false)
	const path = "/api/v1/auth/login"

	palsu := func(i int) map[string]string {
		ip := fmt.Sprintf("203.0.113.%d", i)
		return map[string]string{
			"X-Forwarded-For": ip,
			"X-Real-IP":       ip,
			"True-Client-IP":  ip,
		}
	}

	for i := 1; i <= batasLoginJumlah; i++ {
		if rec := kirimAuth(h, path, "198.51.100.9:5555", palsu(i)); rec.Code == http.StatusTooManyRequests {
			t.Fatalf("request ke-%d sudah 429", i)
		}
	}
	rec := kirimAuth(h, path, "198.51.100.9:5555", palsu(99))
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("header IP palsu meloloskan request: status = %d, mau 429", rec.Code)
	}
}

// Dengan TRUST_PROXY_HEADERS=true, RemoteAddr selalu alamat Caddy. Kunci
// diambil dari entri paling kanan X-Forwarded-For; entri di kirinya
// dikirim klien dan tidak boleh berpengaruh.
func TestRateLimit_XFFPalingKananDipercayaSaatDiaktifkan(t *testing.T) {
	h, _ := serverBatas(t, true)
	const (
		path  = "/api/v1/auth/login"
		caddy = "172.18.0.5:40000"
	)

	xff := func(kiri string) map[string]string {
		return map[string]string{"X-Forwarded-For": kiri + ", 203.0.113.7"}
	}

	for i := 1; i <= batasLoginJumlah; i++ {
		rec := kirimAuth(h, path, caddy, xff(fmt.Sprintf("10.0.0.%d", i)))
		if rec.Code == http.StatusTooManyRequests {
			t.Fatalf("request ke-%d sudah 429", i)
		}
	}

	// Entri kiri diganti lagi, entri kanan tetap: tetap klien yang sama.
	if rec := kirimAuth(h, path, caddy, xff("10.0.0.99")); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("entri kiri X-Forwarded-For meloloskan request: status = %d, mau 429", rec.Code)
	}

	// Klien lain di belakang Caddy yang sama punya jatah sendiri.
	lain := map[string]string{"X-Forwarded-For": "203.0.113.8"}
	if rec := kirimAuth(h, path, caddy, lain); rec.Code == http.StatusTooManyRequests {
		t.Fatal("klien lain di belakang proxy ikut terkena batas")
	}
}

func TestRateLimit_LogoutTidakDibatasi(t *testing.T) {
	h, _ := serverBatas(t, false)

	for i := 1; i <= 3*batasRefreshJumlah; i++ {
		// Tanpa cookie, logout tidak menyentuh database.
		rec := kirimAuth(h, "/api/v1/auth/logout", "198.51.100.9:5555", nil)
		if rec.Code != http.StatusNoContent {
			t.Fatalf("logout ke-%d: status = %d, mau 204", i, rec.Code)
		}
	}
}

// api punya alamat publik sendiri, jadi bisa dihubungi langsung. Header IP tanpa rahasia yang benar
// tidak boleh memberi jatah baru.
func TestRateLimit_IPDariWebButuhRahasia(t *testing.T) {
	const rahasia = "rahasia-uji-yang-panjangnya-cukup-32"
	s := New(config.Config{Env: "test", ProxySecret: rahasia}, Deps{
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
	})
	h := s.Routes()
	const path = "/api/v1/auth/login"
	const perantara = "10.0.0.1:4000"

	kirim := func(kunci, ip string) int {
		return kirimAuth(h, path, perantara, map[string]string{
			ratelimit.HeaderRahasiaWeb: kunci,
			ratelimit.HeaderIPWeb:      ip,
		}).Code
	}

	for i := range batasLoginJumlah {
		if kirim(rahasia, "203.0.113.7") == http.StatusTooManyRequests {
			t.Fatalf("request ke-%d sudah 429", i+1)
		}
	}
	if got := kirim(rahasia, "203.0.113.7"); got != http.StatusTooManyRequests {
		t.Errorf("pengunjung yang sama = %d, mau 429", got)
	}
	if got := kirim(rahasia, "203.0.113.8"); got == http.StatusTooManyRequests {
		t.Error("pengunjung lain ikut kena 429")
	}

	// Rahasia salah: ganti-ganti IP tetap dihitung sebagai satu alamat.
	for i := range batasLoginJumlah {
		kirim("tebakan", fmt.Sprintf("198.51.100.%d", i))
	}
	if got := kirim("tebakan", "198.51.100.200"); got != http.StatusTooManyRequests {
		t.Errorf("IP karangan = %d, mau 429", got)
	}
}
