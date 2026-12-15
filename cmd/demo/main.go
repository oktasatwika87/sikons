// Command demo mengembalikan database demo ke keadaan awal: mengosongkan
// semua tabel lalu mengisi ulang data akun demo, aturan ketersediaan, slot,
// dan contoh konsultasi.
//
// Perintah ini menghapus semua data di DATABASE_URL. Karena itu dia menolak
// jalan kecuali DEMO_MODE persis "true".
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/oktasatwika87/sikons/internal/booking"
	"github.com/oktasatwika87/sikons/internal/config"
	"github.com/oktasatwika87/sikons/internal/db"
	"github.com/oktasatwika87/sikons/internal/demo"
	"github.com/oktasatwika87/sikons/internal/slotgen"
)

const pesanModeDemo = `demo menolak jalan: DEMO_MODE harus "true". Perintah ini MENGHAPUS SEMUA DATA di DATABASE_URL.`

func main() {
	if err := pastikanModeDemo(os.Getenv); err != nil {
		fmt.Fprintln(os.Stderr, pesanModeDemo)
		os.Exit(2)
	}

	if err := run(); err != nil {
		slog.Error("demo gagal", "err", err)
		os.Exit(1)
	}
}

// pastikanModeDemo menolak jalan kalau DEMO_MODE bukan persis "true".
//
// Persis, bukan "true" dalam bentuk lain: "TRUE", "True", "1", dan "yes"
// semuanya ditolak. Perintah ini menghapus seluruh isi database, jadi
// penanda ini harus disengaja, tidak boleh menyala karena salah ketik.
func pastikanModeDemo(getenv func(string) string) error {
	if getenv("DEMO_MODE") != "true" {
		return errors.New(`DEMO_MODE harus "true"`)
	}
	return nil
}

func run() error {
	ctx := context.Background()

	cfg, err := config.Load()
	if err != nil {
		return err
	}

	log := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{
		Level: cfg.LogLevel,
	}))
	slog.SetDefault(log)

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	log.Info("terhubung ke database")

	ringkasan, err := demo.Reset(ctx, demo.Deps{
		Pool:     pool,
		Slotgen:  slotgen.New(pool, cfg.CampusTZ, cfg.SlotHorizonDays),
		Booking:  booking.NewService(pool, cfg.BookingMinLeadMin, cfg.BookingCancelMinHrs, cfg.ReminderLeadHours),
		CampusTZ: cfg.CampusTZ,
		Jam:      time.Now,
	})
	if err != nil {
		return err
	}

	log.Info("reset demo selesai",
		"pengguna", ringkasan.Pengguna,
		"aturan", ringkasan.Aturan,
		"slot", ringkasan.Slot,
		"konsultasi", ringkasan.Konsultasi,
	)
	return nil
}
