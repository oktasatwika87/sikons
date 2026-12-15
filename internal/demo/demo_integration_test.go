package demo

import (
	"context"
	"fmt"
	"math/rand/v2"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/oktasatwika87/sikons/internal/booking"
	"github.com/oktasatwika87/sikons/internal/seed"
	"github.com/oktasatwika87/sikons/internal/slotgen"
)

// Test integrasi untuk reset demo.
//
// PENTING: test ini TIDAK memakai database uji bersama (TEST_DATABASE_URL
// langsung). Reset demo mengosongkan seluruh tabel, dan `go test ./...`
// menjalankan paket-paket secara paralel: kalau test ini memakai database
// yang sama dengan test lain, data test lain ikut terhapus di tengah jalan.
//
// Karena itu test ini membuat database sendiri (sikons_demo_<acak>),
// menerapkan semua migrasi ke sana, lalu menghapusnya setelah selesai.

// TestReset_IdempotenDanMenghapusDataTamu memastikan reset demo:
//
//   - menghasilkan data contoh yang persis seperti yang dijanjikan,
//   - bisa dijalankan dua kali tanpa hasil yang berbeda,
//   - dan benar-benar menghapus data yang datang dari luar (pengguna tamu).
func TestReset_IdempotenDanMenghapusDataTamu(t *testing.T) {
	ctx := context.Background()

	namaDB := buatDatabaseUji(t)
	pool := hubungkanDatabaseUji(t, namaDB)
	terapkanMigrasi(t, pool)

	campusTZ, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		t.Fatalf("memuat zona waktu Asia/Jakarta: %v", err)
	}

	deps := Deps{
		Pool:     pool,
		Slotgen:  slotgen.New(pool, campusTZ, 30),
		Booking:  booking.NewService(pool, 60, 3, 1),
		CampusTZ: campusTZ,
		Jam:      time.Now,
	}

	// --- Reset pertama.
	pertama, err := Reset(ctx, deps)
	if err != nil {
		t.Fatalf("reset pertama gagal: %v", err)
	}

	periksaAngkaAkhir(t, pool, pertama)
	periksaCatatanDosen(t, pool)
	periksaJatahAni(t, pool)

	// --- Sisipkan data tamu: satu pengguna dan satu aturan tambahan.
	if _, err := pool.Exec(ctx, `
		INSERT INTO users (email, password_hash, full_name, role)
		VALUES ('tamu@uji.local', 'x', 'Tamu Uji', 'student')`); err != nil {
		t.Fatalf("menyisipkan pengguna tamu: %v", err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO availability_rules (lecturer_id, day_of_week, start_time, end_time,
		                                slot_duration_min, effective_from)
		SELECT id, 3, '08:00', '09:00', 30, CURRENT_DATE
		FROM users WHERE role = 'lecturer' LIMIT 1`); err != nil {
		t.Fatalf("menyisipkan aturan tambahan: %v", err)
	}

	// --- Reset kedua.
	kedua, err := Reset(ctx, deps)
	if err != nil {
		t.Fatalf("reset kedua gagal: %v", err)
	}

	periksaAngkaAkhir(t, pool, kedua)

	// Slot sengaja tidak dibandingkan: jumlahnya bisa berbeda satu buah
	// kalau reset kedua jatuh tepat di detik pergantian slot. Angka yang
	// dijanjikan (pengguna, aturan, konsultasi per status) tidak bergantung
	// pada hitungan detik.
	if pertama.Pengguna != kedua.Pengguna ||
		pertama.Aturan != kedua.Aturan {
		t.Fatalf("angka hasil reset kedua berbeda: %+v lalu %+v", pertama, kedua)
	}
	for status, jumlah := range pertama.Konsultasi {
		if kedua.Konsultasi[status] != jumlah {
			t.Fatalf("jumlah konsultasi status %q berbeda: %d lalu %d",
				status, jumlah, kedua.Konsultasi[status])
		}
	}

	var tamu int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM users WHERE email = 'tamu@uji.local'`).Scan(&tamu); err != nil {
		t.Fatalf("menghitung pengguna tamu: %v", err)
	}
	if tamu != 0 {
		t.Fatalf("pengguna tamu masih ada setelah reset: %d baris", tamu)
	}
}

// periksaAngkaAkhir memastikan angka akhir sesuai yang dijanjikan.
func periksaAngkaAkhir(t *testing.T, pool *pgxpool.Pool, r Ringkasan) {
	t.Helper()

	if r.Pengguna != 5 {
		t.Errorf("pengguna = %d, mau 5", r.Pengguna)
	}
	if r.Aturan != 20 {
		t.Errorf("aturan = %d, mau 20", r.Aturan)
	}

	mau := map[string]int{
		"completed": 3,
		"no_show":   1,
		"cancelled": 2,
		"confirmed": 7,
	}
	for status, jumlah := range mau {
		if r.Konsultasi[status] != jumlah {
			t.Errorf("konsultasi status %q = %d, mau %d",
				status, r.Konsultasi[status], jumlah)
		}
	}

	total := 0
	for _, jumlah := range r.Konsultasi {
		total += jumlah
	}
	if total != 13 {
		t.Errorf("total konsultasi = %d, mau 13", total)
	}

	// Breakdown per peran harus cocok: 2 dosen, 3 mahasiswa, 0 admin.
	peran := map[string]int{}
	rows, err := pool.Query(context.Background(),
		`SELECT role::text, count(*) FROM users GROUP BY role`)
	if err != nil {
		t.Fatalf("menghitung pengguna per peran: %v", err)
	}
	defer rows.Close()
	for rows.Next() {
		var role string
		var jumlah int
		if err := rows.Scan(&role, &jumlah); err != nil {
			t.Fatalf("membaca pengguna per peran: %v", err)
		}
		peran[role] = jumlah
	}
	if peran["lecturer"] != 2 || peran["student"] != 3 || peran["admin"] != 0 {
		t.Errorf("pengguna per peran = %v, mau 2 dosen, 3 mahasiswa, 0 admin", peran)
	}
}

// periksaCatatanDosen memastikan catatan dosen pada konsultasi selesai
// (L1, L2, L7) benar-benar tersimpan.
func periksaCatatanDosen(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()

	mau := map[string]string{
		"Judul skripsi":             "Judul disetujui. Lanjut susun bab 1 dan bab 2.",
		"Konsultasi KRS semester 7": "Ambil dua mata kuliah pilihan semester ini.",
		"Rancangan basis data":      "Tambahkan relasi tabel jadwal dan ruang.",
	}

	rows, err := pool.Query(context.Background(), `
		SELECT topic, coalesce(lecturer_note, '') FROM bookings
		WHERE lecturer_note IS NOT NULL`)
	if err != nil {
		t.Fatalf("membaca catatan dosen: %v", err)
	}
	defer rows.Close()

	ditemukan := 0
	for rows.Next() {
		var topik, catatan string
		if err := rows.Scan(&topik, &catatan); err != nil {
			t.Fatalf("membaca catatan dosen: %v", err)
		}
		ditemukan++
		harapan, ok := mau[topik]
		if !ok {
			t.Errorf("topik %q punya catatan yang tidak diharapkan: %q", topik, catatan)
			continue
		}
		if catatan != harapan {
			t.Errorf("catatan dosen untuk %q = %q, mau %q", topik, catatan, harapan)
		}
	}
	if err := rows.Err(); err != nil {
		t.Fatalf("membaca catatan dosen: %v", err)
	}
	if ditemukan != len(mau) {
		t.Errorf("jumlah booking dengan catatan dosen = %d, mau %d", ditemukan, len(mau))
	}
}

// periksaJatahAni memastikan akun mahasiswa demo masih punya dua dari tiga
// jatah konsultasi aktif: satu konsultasi yang sudah lewat tidak dihitung.
func periksaJatahAni(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()

	var aktif int
	err := pool.QueryRow(context.Background(), `
		SELECT count(*)
		FROM bookings b
		JOIN slots s ON s.id = b.slot_id
		JOIN users u ON u.id = b.student_id
		WHERE lower(u.email) = lower($1)
		  AND b.status = 'confirmed'
		  AND s.start_at > now()`,
		seed.EmailMahasiswaAni,
	).Scan(&aktif)
	if err != nil {
		t.Fatalf("menghitung jatah aktif ani: %v", err)
	}
	if aktif != 1 {
		t.Errorf("konsultasi mendatang ani = %d, mau 1", aktif)
	}
}

// buatDatabaseUji membuat database baru yang khusus untuk test ini, lalu
// menghapusnya setelah test selesai.
func buatDatabaseUji(t *testing.T) string {
	t.Helper()

	asal := os.Getenv("TEST_DATABASE_URL")
	if asal == "" {
		t.Skip("TEST_DATABASE_URL kosong: test integrasi demo butuh database Postgres")
	}

	nama := fmt.Sprintf("sikons_demo_%d_%d", os.Getpid(), rand.IntN(1000000))

	admin := hubungkanAdmin(t, asal)
	if _, err := admin.Exec(context.Background(), "CREATE DATABASE "+nama); err != nil {
		admin.Close()
		t.Fatalf("membuat database %s: %v", nama, err)
	}
	admin.Close()

	t.Cleanup(func() { hapusDatabaseUji(t, nama) })
	return nama
}

// hapusDatabaseUji menutup semua koneksi ke database lalu menghapusnya.
//
// Koneksi yang masih hidup akan menahan DROP DATABASE, jadi koneksi lain
// harus diputus lebih dulu.
func hapusDatabaseUji(t *testing.T, nama string) {
	t.Helper()

	asal := os.Getenv("TEST_DATABASE_URL")
	if asal == "" {
		return
	}

	admin, err := pgxpool.New(context.Background(), asal)
	if err != nil {
		t.Logf("tidak bisa terhubung ke database admin untuk menghapus %s: %v", nama, err)
		return
	}
	defer admin.Close()

	ctx := context.Background()
	if _, err := admin.Exec(ctx,
		`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1`,
		nama); err != nil {
		t.Logf("tidak bisa memutus koneksi ke %s: %v", nama, err)
	}
	if _, err := admin.Exec(ctx, "DROP DATABASE IF EXISTS "+nama); err != nil {
		t.Logf("tidak bisa menghapus database %s: %v", nama, err)
	}
}

// hubungkanAdmin membuat koneksi ke database postgres untuk keperluan
// membuat dan menghapus database.
func hubungkanAdmin(t *testing.T, dsn string) *pgxpool.Pool {
	t.Helper()

	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatalf("TEST_DATABASE_URL tidak valid: %v", err)
	}
	cfg.ConnConfig.Database = "postgres"

	admin, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatalf("tidak bisa terhubung ke database admin: %v", err)
	}
	return admin
}

// hubungkanDatabaseUji membuat pool ke database yang baru dibuat.
func hubungkanDatabaseUji(t *testing.T, nama string) *pgxpool.Pool {
	t.Helper()

	asal := os.Getenv("TEST_DATABASE_URL")
	cfg, err := pgxpool.ParseConfig(asal)
	if err != nil {
		t.Fatalf("TEST_DATABASE_URL tidak valid: %v", err)
	}
	cfg.ConnConfig.Database = nama

	pool, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatalf("tidak bisa terhubung ke %s: %v", nama, err)
	}
	t.Cleanup(pool.Close)
	return pool
}

// terapkanMigrasi menjalankan semua file migrasi berurutan pada database uji.
//
// Semua file digabung jadi satu string dan dikirim lewat mode simple
// protocol, supaya banyak statement dalam satu file bisa jalan sekaligus.
func terapkanMigrasi(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()

	berkas, err := filepath.Glob(filepath.Join("..", "..", "migrations", "*.up.sql"))
	if err != nil {
		t.Fatalf("mencari berkas migrasi: %v", err)
	}
	sort.Strings(berkas)
	if len(berkas) == 0 {
		t.Fatal("tidak ada berkas migrasi yang ditemukan")
	}

	var semua strings.Builder
	for _, b := range berkas {
		isi, err := os.ReadFile(b)
		if err != nil {
			t.Fatalf("membaca %s: %v", b, err)
		}
		semua.Write(isi)
		semua.WriteString("\n")
	}

	// ConnConfig dipakai langsung, bukan ConnString(): ConnString()
	// mengembalikan DSN asli apa adanya, jadi perubahan nama database
	// yang sudah dilakukan akan hilang.
	connCfg := pool.Config().ConnConfig.Copy()
	connCfg.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol

	conn, err := pgx.ConnectConfig(context.Background(), connCfg)
	if err != nil {
		t.Fatalf("tidak bisa terhubung untuk migrasi: %v", err)
	}
	defer conn.Close(context.Background())

	if _, err := conn.Exec(context.Background(), semua.String()); err != nil {
		t.Fatalf("menjalankan migrasi: %v", err)
	}
}
