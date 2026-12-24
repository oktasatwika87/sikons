package config

import (
	"os"
	"testing"
)

func TestLoad_DatabaseURLKosong_Ditolak(t *testing.T) {
	// Pastikan DATABASE_URL dan JWT_SECRET tidak ada di env.
	orig := map[string]string{
		"DATABASE_URL": os.Getenv("DATABASE_URL"),
		"JWT_SECRET":   os.Getenv("JWT_SECRET"),
	}
	os.Unsetenv("DATABASE_URL")
	os.Unsetenv("JWT_SECRET")
	defer func() {
		for k, v := range orig {
			if v == "" {
				os.Unsetenv(k)
			} else {
				os.Setenv(k, v)
			}
		}
	}()

	_, err := Load()
	if err == nil {
		t.Fatal("Load() seharusnya gagal karena DATABASE_URL kosong")
	}
}

func TestLoad_JWTSecretKosong_TetapBerhasil(t *testing.T) {
	// Pastikan DATABASE_URL ada tapi JWT_SECRET kosong.
	orig := map[string]string{
		"DATABASE_URL": os.Getenv("DATABASE_URL"),
		"JWT_SECRET":   os.Getenv("JWT_SECRET"),
	}
	os.Setenv("DATABASE_URL", "postgres://test:test@localhost:5432/test?sslmode=disable")
	os.Unsetenv("JWT_SECRET")
	defer func() {
		for k, v := range orig {
			if v == "" {
				os.Unsetenv(k)
			} else {
				os.Setenv(k, v)
			}
		}
	}()

	_, err := Load()
	if err != nil {
		t.Fatalf("Load() seharusnya berhasil tanpa JWT_SECRET, tapi error: %v", err)
	}
}

func TestLoad_TrustProxyHeaders(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://test:test@localhost:5432/test?sslmode=disable")

	kasus := []struct {
		nilai string
		mau   bool
		gagal bool
	}{
		{nilai: "", mau: false},
		{nilai: "true", mau: true},
		{nilai: "false", mau: false},
		// Salah ketik harus menggagalkan start, bukan diam-diam dianggap false.
		{nilai: "ture", gagal: true},
	}

	for _, k := range kasus {
		t.Run("nilai="+k.nilai, func(t *testing.T) {
			t.Setenv("TRUST_PROXY_HEADERS", k.nilai)

			cfg, err := Load()
			if k.gagal {
				if err == nil {
					t.Fatal("Load() seharusnya gagal untuk nilai yang bukan boolean")
				}
				return
			}
			if err != nil {
				t.Fatalf("Load() gagal: %v", err)
			}
			if cfg.TrustProxyHeaders != k.mau {
				t.Errorf("TrustProxyHeaders = %v, mau %v", cfg.TrustProxyHeaders, k.mau)
			}
		})
	}
}

func TestLoad_ProxySecretPendekDitolak(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://test:test@localhost:5432/test?sslmode=disable")

	t.Setenv("PROXY_SECRET", "pendek")
	if _, err := Load(); err == nil {
		t.Fatal("Load() seharusnya gagal untuk PROXY_SECRET yang pendek")
	}

	t.Setenv("PROXY_SECRET", "12345678901234567890123456789012")
	if _, err := Load(); err != nil {
		t.Fatalf("Load() gagal: %v", err)
	}
}

func TestLoad_PortDariHosting(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://test:test@localhost:5432/test?sslmode=disable")

	kasus := []struct {
		nama, httpPort, port, mau string
	}{
		{"tidak ada yang diisi", "", "", "8080"},
		{"cuma PORT", "", "3456", "3456"},
		{"HTTP_PORT menang", "9000", "3456", "9000"},
	}
	for _, k := range kasus {
		t.Run(k.nama, func(t *testing.T) {
			t.Setenv("HTTP_PORT", k.httpPort)
			t.Setenv("PORT", k.port)

			cfg, err := Load()
			if err != nil {
				t.Fatalf("Load() gagal: %v", err)
			}
			if cfg.HTTPPort != k.mau {
				t.Errorf("HTTPPort = %q, mau %q", cfg.HTTPPort, k.mau)
			}
		})
	}
}
