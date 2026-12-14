package server

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"github.com/oktasatwika87/sikons/internal/auth"
	"github.com/oktasatwika87/sikons/internal/config"
)

// TestMain di package ini:
// 1. Set bcrypt cost ke minimum untuk speed di test.
// 2. Setup koneksi database untuk test integrasi.

var poolUji *pgxpool.Pool
var cfgUji config.Config
var skipIfNoDB bool // true saat TEST_DATABASE_URL kosong: semua test DB diskip

// testLogger implements *slog.Logger untuk test.
var logUji = newTestLogger()

func newTestLogger() *testLogger {
	return &testLogger{}
}

type testLogger struct{}

func (l *testLogger) Debug(msg string, args ...any) {}
func (l *testLogger) Info(msg string, args ...any)  {}
func (l *testLogger) Warn(msg string, args ...any)  {}
func (l *testLogger) Error(msg string, args ...any) {}
func (l *testLogger) With(args ...any) *testLogger  { return l }

func TestMain(m *testing.M) {
	auth.SetBcryptCostUntukTest(bcrypt.MinCost)

	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		skipIfNoDB = true
		fmt.Println("TEST_DATABASE_URL kosong: test integrasi server dilewati")
		os.Exit(0)
	}

	// Zona waktu kampus DIKUNCI ke Asia/Jakarta, bukan time.Local.
	//
	// time.Local mengikuti zona waktu mesin, jadi hasil test bisa berbeda
	// antara laptop dan CI, atau berubah sendiri kalau zona mesin diganti.
	// Kalau file zona tidak ada, setup test berhenti dengan pesan jelas:
	// lebih baik test gagal dengan pesan yang jelas daripada diam-diam
	// memakai UTC.
	campusTZ, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		fmt.Println("zona waktu Asia/Jakarta tidak bisa dimuat:", err)
		os.Exit(1)
	}

	cfg, err := config.Load()
	if err != nil {
		cfg = config.Config{
			CampusTZ:          campusTZ,
			SlotHorizonDays:   30,
			BookingMinLeadMin: 60,
		}
	} else {
		if cfg.CampusTZ == nil {
			cfg.CampusTZ = campusTZ
		}
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	poolUji, err = pgxpool.New(ctx, dsn)
	if err != nil {
		fmt.Println("tidak bisa terhubung ke database uji:", err)
		os.Exit(1)
	}
	if err := poolUji.Ping(ctx); err != nil {
		fmt.Println("database uji tidak merespons:", err)
		os.Exit(1)
	}

	cfgUji = cfg
	kode := m.Run()
	poolUji.Close()
	os.Exit(kode)
}
