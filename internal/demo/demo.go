// Package demo mengembalikan database demo ke keadaan awal: mengosongkan
// semua tabel lalu mengisi ulang data akun demo, aturan ketersediaan, slot,
// dan contoh konsultasi.
//
// Paket ini menghapus data. Karena itu perintah yang memakainya (cmd/demo)
// menolak jalan kecuali DEMO_MODE persis "true".
package demo

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/oktasatwika87/sikons/internal/booking"
	"github.com/oktasatwika87/sikons/internal/seed"
	"github.com/oktasatwika87/sikons/internal/slotgen"
)

// Deps adalah seluruh dependensi yang dibutuhkan Reset.
type Deps struct {
	// Pool koneksi database yang akan dikosongkan.
	Pool *pgxpool.Pool

	// Slotgen dipakai untuk membuat slot dari aturan ketersediaan.
	Slotgen *slotgen.Service

	// Booking dipakai untuk membuat konsultasi masa depan, supaya status
	// slot, kunci baris, notifikasi pengingat, dan batas tiga konsultasi
	// aktif berjalan seperti pemakaian asli.
	Booking *booking.Service

	// CampusTZ adalah zona waktu kampus.
	CampusTZ *time.Location

	// Jam adalah sumber waktu sekarang. Kosong berarti time.Now.
	Jam func() time.Time
}

// Ringkasan menyimpan hasil akhir reset.
type Ringkasan struct {
	// Pengguna adalah jumlah akun yang ada setelah reset.
	Pengguna int `json:"pengguna"`
	// Aturan adalah jumlah aturan ketersediaan.
	Aturan int `json:"aturan"`
	// Slot adalah jumlah slot yang tersedia.
	Slot int `json:"slot"`
	// Konsultasi adalah jumlah konsultasi per status.
	Konsultasi map[string]int `json:"konsultasi"`
}

// Reset mengosongkan database lalu mengisinya ulang dengan data demo.
//
// Urutan kerjanya penting dan tidak boleh diubah:
//
//  1. Kosongkan semua tabel dalam satu transaksi.
//  2. Isi akun demo, profil dosen, dan aturan ketersediaan.
//  3. Rekonsiliasi slot untuk setiap dosen.
//  4. Tulis konsultasi masa lalu langsung lewat SQL.
//  5. Buat konsultasi masa depan lewat layanan booking.
//
// Kolom-kolom ini saling bergantung: slot harus ada sebelum konsultasi
// bisa dibuat, dan aturan harus ada sebelum slot bisa di-generate.
func Reset(ctx context.Context, deps Deps) (Ringkasan, error) {
	log := slog.Default()

	if deps.Pool == nil {
		return Ringkasan{}, errors.New("demo: pool database kosong")
	}
	if deps.Slotgen == nil {
		return Ringkasan{}, errors.New("demo: layanan slotgen kosong")
	}
	if deps.Booking == nil {
		return Ringkasan{}, errors.New("demo: layanan booking kosong")
	}
	if deps.CampusTZ == nil {
		return Ringkasan{}, errors.New("demo: zona waktu kampus kosong")
	}
	if deps.Jam == nil {
		deps.Jam = time.Now
	}
	// Samakan sumber jam slotgen dengan sumber jam demo, supaya keduanya
	// menghitung "masa lalu" dengan batas yang sama.
	deps.Slotgen.SetJamUntukTest(deps.Jam)

	now := deps.Jam().In(deps.CampusTZ)
	hariIni := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, deps.CampusTZ)

	// 1. Kosongkan semua tabel.
	if err := kosongkan(ctx, deps.Pool); err != nil {
		return Ringkasan{}, fmt.Errorf("mengosongkan database: %w", err)
	}
	log.Info("database demo dikosongkan")

	// 2. Isi akun demo dan aturan ketersediaan.
	//
	// Aturan berlaku mulai 28 hari lalu, supaya riwayat konsultasi yang
	// akan dibuat terpisah di bawah tidak terlihat seperti muncul dari
	// entah mana.
	if err := seed.Isi(ctx, deps.Pool, seed.Opsi{
		DenganAdmin:  false,
		BerlakuSejak: hariIni.AddDate(0, 0, -28),
	}); err != nil {
		return Ringkasan{}, fmt.Errorf("mengisi data awal: %w", err)
	}
	log.Info("data awal demo diisi")

	// 3. Rekonsiliasi slot untuk setiap dosen.
	if err := rekonsiliasiSlot(ctx, deps, log); err != nil {
		return Ringkasan{}, err
	}

	// 4. Konsultasi masa lalu, lewat SQL langsung.
	if err := buatKonsultasiLampau(ctx, deps, hariIni); err != nil {
		return Ringkasan{}, err
	}
	log.Info("konsultasi masa lalu dibuat", "jumlah", len(daftarLampau))

	// 5. Konsultasi masa depan, lewat layanan booking.
	if err := buatKonsultasiMendatang(ctx, deps, hariIni, log); err != nil {
		return Ringkasan{}, err
	}
	log.Info("konsultasi masa depan dibuat", "jumlah", len(daftarMendatang))

	return hitungRingkasan(ctx, deps.Pool)
}

// kosongkan mengosongkan seluruh tabel aplikasi dalam satu transaksi.
//
// CASCADE dipakai supaya tabel yang merujuk ikut kosong: refresh_tokens,
// idempotency_keys, dan notifications semuanya menempel ke users.
func kosongkan(ctx context.Context, pool *pgxpool.Pool) error {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("memulai transaksi: %w", err)
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx, `
		TRUNCATE notifications, idempotency_keys, refresh_tokens, bookings,
		       slots, availability_exceptions, availability_rules,
		       lecturer_profiles, users CASCADE`)
	if err != nil {
		return fmt.Errorf("truncate: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit: %w", err)
	}
	return nil
}

// rekonsiliasiSlot membuat slot untuk setiap dosen aktif, memakai layanan
// slotgen yang sama dengan perintah generate-slots.
func rekonsiliasiSlot(ctx context.Context, deps Deps, log *slog.Logger) error {
	rows, err := deps.Pool.Query(ctx, `
		SELECT u.id::text
		FROM users u
		JOIN lecturer_profiles lp ON lp.user_id = u.id
		WHERE u.role = 'lecturer' AND u.is_active = true
		ORDER BY u.id`)
	if err != nil {
		return fmt.Errorf("mencari dosen: %w", err)
	}
	defer rows.Close()

	var lecturerIDs []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return fmt.Errorf("membaca dosen: %w", err)
		}
		lecturerIDs = append(lecturerIDs, id)
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("membaca daftar dosen: %w", err)
	}

	from, to := slotgen.JendelaDefault(deps.Jam(), deps.CampusTZ, deps.Slotgen.Horizon())
	for _, id := range lecturerIDs {
		ringkasan, err := deps.Slotgen.Reconcile(ctx, id, from, to, log)
		if err != nil {
			return fmt.Errorf("rekonsiliasi slot dosen %s: %w", id, err)
		}
		log.Info("slot dosen direkonsiliasi",
			"lecturer_id", id,
			"dibuat", ringkasan.Created,
			"dihapus", ringkasan.Deleted)
	}
	return nil
}

// buatKonsultasiLampau menulis konsultasi yang sudah lewat.
//
// Semuanya ditulis lewat SQL langsung, bukan lewat layanan booking:
// layanan booking menolak memesan waktu lampau. Satu transaksi untuk
// semuanya, supaya database tidak pernah terlihat setengah jadi.
func buatKonsultasiLampau(ctx context.Context, deps Deps, hariIni time.Time) error {
	tx, err := deps.Pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("memulai transaksi: %w", err)
	}
	defer tx.Rollback(ctx)

	for _, k := range daftarLampau {
		dosenID, err := cariUserID(ctx, tx, k.dosen)
		if err != nil {
			return err
		}
		mahasiswaID, err := cariUserID(ctx, tx, k.mahasiswa)
		if err != nil {
			return err
		}

		mulai := jamDi(mundur(hariIni, k.mundur), k.jam, deps.CampusTZ)
		selesai := mulai.Add(30 * time.Minute)

		// Slot konsultasi batal tetap 'open': dibatalkannya booking tidak
		// membuat slot itu terisi. Konsultasi lain membuat slotnya 'booked'.
		statusSlot := "booked"
		if k.batalkan {
			statusSlot = "open"
		}

		var slotID string
		err = tx.QueryRow(ctx, `
			INSERT INTO slots (lecturer_id, start_at, end_at, status)
			VALUES ($1::uuid, $2, $3, $4::slot_status)
			RETURNING id::text`,
			dosenID, mulai.UTC(), selesai.UTC(), statusSlot,
		).Scan(&slotID)
		if err != nil {
			return fmt.Errorf("membuat slot %s: %w", k.kode, err)
		}

		var batalkanAt *time.Time
		var dibatalkanOleh *string
		var alasan *string
		if k.batalkan {
			// Dibatalkan beberapa jam sebelum mulai, jadi timestamp
			// pembatalannya bukan sekarang: sekarang ada di masa depan
			// dan terlihat aneh di riwayat.
			waktu := mulai.Add(-time.Duration(k.jamDibatalkan) * time.Hour)
			dibatalkanOleh = &mahasiswaID
			batalkanAt = &waktu
			if k.alasanBatal != "" {
				alasan = &k.alasanBatal
			}
		}

		var deskripsi *string
		if k.deskripsi != "" {
			deskripsi = &k.deskripsi
		}
		var catatan *string
		if k.catatanDosen != "" {
			catatan = &k.catatanDosen
		}

		_, err = tx.Exec(ctx, `
			INSERT INTO bookings (slot_id, student_id, topic, description, status,
			                      lecturer_note, cancelled_at, cancelled_by, cancel_reason,
			                      created_at)
			VALUES ($1::uuid, $2::uuid, $3, $4, $5::booking_status, $6, $7, $8::uuid, $9, $10)`,
			slotID, mahasiswaID, k.topik, deskripsi, k.status, catatan,
			batalkanAt, dibatalkanOleh, alasan, mulai.AddDate(0, 0, -3),
		)
		if err != nil {
			return fmt.Errorf("membuat booking %s: %w", k.kode, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit: %w", err)
	}
	return nil
}

// buatKonsultasiMendatang membuat konsultasi yang akan datang lewat layanan
// booking.
//
// Kalau jam sasaran tidak ada (misalnya hari ini sudah lewat jam itu, atau
// hari ini bukan hari kerja) atau ditolak karena terlalu dekat dengan waktu
// sekarang, geser ke hari kerja berikutnya di jam yang sama. Maksimal lima
// kali geser.
func buatKonsultasiMendatang(ctx context.Context, deps Deps, hariIni time.Time, log *slog.Logger) error {
	const maksGeser = 5

	for _, k := range daftarMendatang {
		dosenID, err := cariUserID(ctx, deps.Pool, k.dosen)
		if err != nil {
			return err
		}
		mahasiswaID, err := cariUserID(ctx, deps.Pool, k.mahasiswa)
		if err != nil {
			return err
		}

		tanggal := maju(hariIni, k.maju)
		berhasil := false

		for percobaan := 0; percobaan <= maksGeser; percobaan++ {
			mulai := jamDi(tanggal, k.jam, deps.CampusTZ)

			slotID, err := cariSlot(ctx, deps.Pool, dosenID, mulai)
			if err != nil {
				return err
			}
			if slotID == "" {
				log.Warn("jam sasaran tidak ada, geser ke hari kerja berikutnya",
					"kode", k.kode,
					"tanggal", tanggal.Format("2006-01-02"),
					"jam", k.jam)
				tanggal = hariKerjaBerikut(tanggal)
				continue
			}

			_, err = deps.Booking.Create(ctx, booking.CreateInput{
				SlotID:      slotID,
				StudentID:   mahasiswaID,
				Topic:       k.topik,
				Description: k.deskripsi,
			})
			if errors.Is(err, booking.ErrSlotTooSoon) {
				log.Warn("jam mulai terlalu dekat untuk dipesan, geser ke hari kerja berikutnya",
					"kode", k.kode,
					"tanggal", tanggal.Format("2006-01-02"),
					"jam", k.jam)
				tanggal = hariKerjaBerikut(tanggal)
				continue
			}
			if err != nil {
				return fmt.Errorf("membuat booking %s: %w", k.kode, err)
			}

			berhasil = true
			break
		}

		if !berhasil {
			return fmt.Errorf("konsultasi %s tidak bisa dibuat setelah %d kali geser", k.kode, maksGeser)
		}
	}
	return nil
}

// cariUserID mencari id pengguna dari email.
func cariUserID(ctx context.Context, q querier, email string) (string, error) {
	var id string
	err := q.QueryRow(ctx, `SELECT id::text FROM users WHERE lower(email) = lower($1)`, email).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", fmt.Errorf("pengguna %s tidak ditemukan", email)
	}
	if err != nil {
		return "", fmt.Errorf("mencari pengguna %s: %w", email, err)
	}
	return id, nil
}

// cariSlot mencari id slot pada jam tertentu milik seorang dosen.
func cariSlot(ctx context.Context, pool *pgxpool.Pool, dosenID string, mulai time.Time) (string, error) {
	var id string
	err := pool.QueryRow(ctx, `
		SELECT id::text FROM slots
		WHERE lecturer_id = $1::uuid AND start_at = $2`,
		dosenID, mulai.UTC(),
	).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("mencari slot: %w", err)
	}
	return id, nil
}

// querier adalah bagian kecil dari pgx yang dipakai pool dan transaksi.
type querier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// hitungRingkasan menghitung angka akhir setelah reset.
func hitungRingkasan(ctx context.Context, pool *pgxpool.Pool) (Ringkasan, error) {
	var r Ringkasan
	r.Konsultasi = map[string]int{}

	if err := pool.QueryRow(ctx, `SELECT count(*) FROM users`).Scan(&r.Pengguna); err != nil {
		return Ringkasan{}, fmt.Errorf("menghitung pengguna: %w", err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM availability_rules`).Scan(&r.Aturan); err != nil {
		return Ringkasan{}, fmt.Errorf("menghitung aturan: %w", err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM slots`).Scan(&r.Slot); err != nil {
		return Ringkasan{}, fmt.Errorf("menghitung slot: %w", err)
	}

	rows, err := pool.Query(ctx, `
		SELECT status::text, count(*) FROM bookings GROUP BY status`)
	if err != nil {
		return Ringkasan{}, fmt.Errorf("menghitung konsultasi: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var status string
		var jumlah int
		if err := rows.Scan(&status, &jumlah); err != nil {
			return Ringkasan{}, fmt.Errorf("membaca hitungan konsultasi: %w", err)
		}
		r.Konsultasi[status] = jumlah
	}
	if err := rows.Err(); err != nil {
		return Ringkasan{}, fmt.Errorf("membaca hitungan konsultasi: %w", err)
	}

	return r, nil
}
