// Package seed mengisi data awal ke database: akun demo, profil dosen, dan
// aturan ketersediaan.
//
// Dipisah dari cmd/seed supaya paket lain, misalnya reset demo, bisa memakai
// data awal yang sama persis tanpa menyalin teksnya.
//
// Idempoten: dijalankan dua kali tidak menggandakan data.
package seed

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/oktasatwika87/sikons/internal/auth"
)

// Data akun demo.
//
// Sandi semua akun demo sengaja diketahui publik untuk keperluan pengujian
// dan demo. Ini AMAN karena hanya dipakai di lingkungan development, test, dan
// server demo publik.
const (
	// PasswordDemo adalah sandi semua akun demo.
	PasswordDemo = "password123"

	// EmailAdmin adalah akun admin. Hanya cmd/seed yang membuatnya.
	EmailAdmin = "admin@sikons.test"

	// EmailDosenBudi dan EmailDosenSiti adalah dua dosen demo.
	EmailDosenBudi = "budi@sikons.test"
	EmailDosenSiti = "siti@sikons.test"

	// EmailMahasiswaAni, EmailMahasiswaDedi, dan EmailMahasiswaRina adalah
	// tiga mahasiswa demo.
	EmailMahasiswaAni  = "ani@sikons.test"
	EmailMahasiswaDedi = "dedi@sikons.test"
	EmailMahasiswaRina = "rina@sikons.test"
)

// EmailDosen berisi email semua dosen demo, urut seperti yang dipakai
// database.
var EmailDosen = []string{EmailDosenBudi, EmailDosenSiti}

// EmailMahasiswa berisi email semua mahasiswa demo.
var EmailMahasiswa = []string{EmailMahasiswaAni, EmailMahasiswaDedi, EmailMahasiswaRina}

type dosen struct {
	email      string
	fullName   string
	nidn       string
	department string
	room       string
}

type mahasiswa struct {
	email    string
	fullName string
	nim      string
}

var dosenDemo = []dosen{
	{EmailDosenBudi, "Dr. Budi Santoso", "198501012010121001", "Informatika", "Gedung C, Ruang 301"},
	{EmailDosenSiti, "Siti Nurhaliza, M.T.", "199002152020122001", "Sistem Informasi", "Gedung A, Ruang 205"},
}

var mahasiswaDemo = []mahasiswa{
	{EmailMahasiswaAni, "Ani Rahmawati", "G65120001"},
	{EmailMahasiswaDedi, "Dedi Kurniawan", "G65120002"},
	{EmailMahasiswaRina, "Rina Wulandari", "G65120003"},
}

// Opsi mengatur isi data awal.
type Opsi struct {
	// DenganAdmin menentukan apakah akun admin ikut dibuat.
	//
	// Reset demo sengaja TIDAK membuat admin: perannya tidak punya fitur,
	// dan akun bersandi publik di server demo terlihat buruk. cmd/seed untuk
	// lokal tetap membuat admin seperti biasa.
	DenganAdmin bool

	// BerlakuSince adalah tanggal mulai berlaku aturan ketersediaan
	// (effective_from). Nilai kosong berarti aturan berlaku mulai tanggal
	// hari ini di database.
	BerlakuSejak time.Time
}

// Isi mengisi akun demo, profil dosen, dan aturan ketersediaan.
//
// Idempoten: email yang sudah ada tidak digandakan, dan aturan yang sudah
// ada tidak disisipkan dua kali.
func Isi(ctx context.Context, pool *pgxpool.Pool, opsi Opsi) error {
	// Hash password sekali, dipakai semua akun.
	// Pakai auth.HashPassword supaya konsisten dengan jalur register.
	hash, err := auth.HashPassword(PasswordDemo)
	if err != nil {
		return err
	}

	// ON CONFLICT DO NOTHING: idempoten. Email adalah unique constraint.
	// Kalau email sudah ada, tidak ada yang berubah.

	// --- Admin
	if opsi.DenganAdmin {
		if _, err := pool.Exec(ctx, `
			INSERT INTO users (email, password_hash, full_name, role)
			VALUES ($1, $2, $3, 'admin')
			ON CONFLICT (lower(email)) DO NOTHING`,
			EmailAdmin, hash, "Administrator SIKONS",
		); err != nil {
			return err
		}
	}

	// --- Dosen dengan lecturer_profiles
	for _, l := range dosenDemo {
		// Ambil user_id yang baru diinsert (atau yang sudah ada).
		var userID string
		err := pool.QueryRow(ctx, `
			INSERT INTO users (email, password_hash, full_name, role, identity_number)
			VALUES ($1, $2, $3, 'lecturer', $4)
			ON CONFLICT (lower(email)) DO UPDATE SET email = EXCLUDED.email
			RETURNING id::text`,
			l.email, hash, l.fullName, l.nidn,
		).Scan(&userID)
		if err != nil {
			return err
		}

		// lecturer_profiles tidak punya unique constraint yang bagus untuk ON CONFLICT.
		// Pakai ON CONFLICT DO NOTHING terhadap foreign key (user_id).
		if _, err := pool.Exec(ctx, `
			INSERT INTO lecturer_profiles (user_id, department, room)
			VALUES ($1::uuid, $2, $3)
			ON CONFLICT (user_id) DO NOTHING`,
			userID, l.department, l.room,
		); err != nil {
			return err
		}
	}

	// --- Mahasiswa
	for _, s := range mahasiswaDemo {
		if _, err := pool.Exec(ctx, `
			INSERT INTO users (email, password_hash, full_name, role, identity_number)
			VALUES ($1, $2, $3, 'student', $4)
			ON CONFLICT (lower(email)) DO NOTHING`,
			s.email, hash, s.fullName, s.nim,
		); err != nil {
			return err
		}
	}

	// --- Aturan ketersediaan untuk dosen demo
	// Idempoten: cek dulu apakah aturan aktif sudah ada.
	// EXCLUDE constraint mencegah duplikat tapi tidak bisa pakai ON CONFLICT DO
	// NOTHING, jadi pengecekan manual diperlukan.
	for _, l := range dosenDemo {
		var userID string
		err := pool.QueryRow(ctx, `
			SELECT id::text FROM users WHERE lower(email) = lower($1)`,
			l.email,
		).Scan(&userID)
		if err != nil {
			slog.Warn("dosen tidak ditemukan di seed, lewati aturan ketersediaan",
				"email", l.email)
			continue
		}

		// Senin-Jumat, 09:00-12:00 dan 13:00-17:00, slot 30 menit.
		// Waktu Jakarta, senin=1 .. jumat=5.
		rules := [][4]string{
			{"1", "09:00", "12:00"},
			{"1", "13:00", "17:00"},
			{"2", "09:00", "12:00"},
			{"2", "13:00", "17:00"},
			{"3", "09:00", "12:00"},
			{"3", "13:00", "17:00"},
			{"4", "09:00", "12:00"},
			{"4", "13:00", "17:00"},
			{"5", "09:00", "12:00"},
			{"5", "13:00", "17:00"},
		}
		for _, rule := range rules {
			dayOfWeek := rule[0]
			startTime := rule[1]
			endTime := rule[2]

			var exists bool
			err := pool.QueryRow(ctx, `
				SELECT true FROM availability_rules
				WHERE lecturer_id = $1::uuid
				  AND day_of_week = $2
				  AND start_time = $3::time
				  AND end_time = $4::time
				  AND is_active = true`,
				userID, dayOfWeek, startTime, endTime,
			).Scan(&exists)
			if err == nil && exists {
				// Sudah ada, lewati.
				continue
			}

			args := []any{userID, dayOfWeek, startTime, endTime}
			args = append(args, opsi.argumenEffectiveFrom()...)
			_, err = pool.Exec(ctx, fmt.Sprintf(`
				INSERT INTO availability_rules
					(lecturer_id, day_of_week, start_time, end_time,
					 slot_duration_min, effective_from)
				VALUES ($1::uuid, $2, $3::time, $4::time, 30, %s)
				ON CONFLICT DO NOTHING`,
				opsi.ekspresiEffectiveFrom()),
				args...,
			)
			if err != nil {
				return fmt.Errorf("gagal insert aturan ketersediaan %s %s-%s: %w",
					dayOfWeek, startTime, endTime, err)
			}
		}
		slog.Info("aturan ketersediaan dibuat", "email", l.email)
	}

	return nil
}

// ekspresiEffectiveFrom mengembalikan potongan SQL untuk tanggal mulai
// berlaku aturan. Nilai kosong berarti pakai CURRENT_DATE, sama seperti
// perilaku seed sebelum tanggal mulai berlaku bisa diatur.
func (o Opsi) ekspresiEffectiveFrom() string {
	if o.BerlakuSejak.IsZero() {
		return "CURRENT_DATE"
	}
	return "$5::date"
}

// argumenEffectiveFrom mengembalikan argumen tambahan untuk potongan SQL di
// atas. Kosong kalau tanggal mulai berlaku tidak diatur.
func (o Opsi) argumenEffectiveFrom() []any {
	if o.BerlakuSejak.IsZero() {
		return nil
	}
	return []any{o.BerlakuSejak.Format("2006-01-02")}
}
