// Command seed mengisi data awal ke database.
// Idempoten: dijalankan dua kali tidak menggandakan data.
//
// Isi datanya sendiri ada di package internal/seed, supaya perintah lain
// (misalnya reset demo) memakai data awal yang sama persis.
package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/oktasatwika87/sikons/internal/db"
	"github.com/oktasatwika87/sikons/internal/seed"
)

// Ambil DATABASE_URL langsung dari env, tidak lewat config.Load() yang juga
// butuh konfigurasi lain yang tidak diperlukan seed.
func databaseURL() string {
	url := os.Getenv("DATABASE_URL")
	if url != "" {
		return url
	}

	// Fallback untuk compose: host postgres, port 5432.
	host := getEnvOr("POSTGRES_HOST", "localhost")
	port := getEnvOr("POSTGRES_PORT", "5433")
	user := getEnvOr("POSTGRES_USER", "sikons")
	pass := getEnvOr("POSTGRES_PASSWORD", "sikons_dev")
	dbname := getEnvOr("POSTGRES_DB", "sikons")
	return "postgres://" + user + ":" + pass + "@" + host + ":" + port + "/" + dbname + "?sslmode=disable"
}

func getEnvOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	if err := run(); err != nil {
		slog.Error("seed gagal", "err", err)
		os.Exit(1)
	}
}

func run() error {
	ctx := context.Background()
	pool, err := db.Connect(ctx, databaseURL())
	if err != nil {
		return err
	}
	defer pool.Close()

	log := slog.New(slog.NewTextHandler(os.Stdout, nil))
	slog.SetDefault(log)
	slog.Info("terhubung ke database")

	// Aturan ketersediaan berlaku mulai tanggal hari ini di zona kampus.
	// Dulu ini CURRENT_DATE, yaitu tanggal menurut zona time database.
	campusTZ, err := time.LoadLocation(getEnvOr("CAMPUS_TIMEZONE", "Asia/Jakarta"))
	if err != nil {
		return fmt.Errorf("CAMPUS_TIMEZONE tidak valid: %w", err)
	}
	now := time.Now().In(campusTZ)
	berlakuSejak := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, campusTZ)

	if err := seed.Isi(ctx, pool, seed.Opsi{
		DenganAdmin:  true,
		BerlakuSejak: berlakuSejak,
	}); err != nil {
		return err
	}

	slog.Info("seed selesai")
	return nil
}
