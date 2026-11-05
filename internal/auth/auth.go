// Package auth menangani identitas: password, token, dan siapa-boleh-apa.
package auth

import (
	"context"
	"errors"
	"time"
)

// Peran yang dikenal sistem. Dibuat konstanta supaya salah ketik ketahuan saat
// compile, bukan saat seseorang diam-diam kehilangan akses.
const (
	RoleStudent  = "student"
	RoleLecturer = "lecturer"
	RoleAdmin    = "admin"
)

var (
	ErrEmailTaken          = errors.New("email sudah terdaftar")
	ErrIdentityNumberTaken = errors.New("NIM sudah terdaftar")
	ErrEmailInvalid        = errors.New("email tidak valid")
	ErrFullNameRequired    = errors.New("nama lengkap wajib diisi")
	ErrInvalidCredentials  = errors.New("email atau kata sandi salah")
	ErrAccountInactive     = errors.New("akun dinonaktifkan")
	ErrPasswordTooShort    = errors.New("kata sandi minimal 8 karakter")
	ErrPasswordTooLong     = errors.New("kata sandi maksimal 72 karakter")
	ErrTokenInvalid        = errors.New("token tidak valid")
	ErrTokenExpired        = errors.New("token kedaluwarsa")
	ErrSecretTooShort      = errors.New("JWT_SECRET minimal 32 karakter")
	ErrRefreshTokenInvalid = errors.New("refresh token tidak valid")
	ErrRefreshTokenExpired = errors.New("refresh token kedaluwarsa")
	ErrRefreshTokenReused  = errors.New("refresh token sudah dipakai: kemungkinan dicuri")
	ErrRefreshInProgress   = errors.New("refresh token sedang diproses")
)

// RefreshGracePeriod adalah window waktu di mana reuse token oleh request yang
// kalah balapan dianggap wajar, bukan pencurian. Selama penerus token itu belum
// dicabut dan masih dalam grace period, sistem menganggap kedua request adalah
// dari sesi yang sama (misalnya: tab browser berbeda).
var RefreshGracePeriod = 30 * time.Second

// RefreshSuccessorMinAge adalah umur minimum pengganti token agar dianggap
// "kemungkinan balasan hilang" (kasus halaman di-reload, server commit tapi
// cookie baru tidak sampai ke browser). Di bawah umur ini, request yang
// mengirim ulang token lama tetap dianggap balapan wajar -> 409.
//
// Alasan 2 detik: request dari tab lain datang dalam hitungan milidetik
// (jauh di bawah 1 detik), sedangkan balasan yang hilang baru dikirim
// ulang di page load berikutnya: yaitu setelah halaman selesai di-render
// dan JavaScript AuthContext berjalan, yang memakan waktu ratusan
// milidetik sampai beberapa detik pada jaringan lambat. Batas 2 detik
// cukup lebar untuk tab paralel, cukup ketat untuk "balasan hilang".
const RefreshSuccessorMinAge = 2 * time.Second

// gracePeriod dan successorMinAge adalah variabel yang bisa di-overwrite
// oleh test. Pola sama dengan bcryptCost.
var gracePeriod = RefreshGracePeriod
var successorMinAge = RefreshSuccessorMinAge

// SetGracePeriodUntukTest menimpa grace period untuk keperluan test.
// Harus dipanggil di awal setiap test yang butuh nilai non-standar.
func SetGracePeriodUntukTest(d time.Duration) {
	gracePeriod = d
}

// SetSuccessorMinAgeUntukTest menimpa successor min age untuk test.
func SetSuccessorMinAgeUntukTest(d time.Duration) {
	successorMinAge = d
}

// ResetSuccessorMinAgeMengambang mengembalikan successor min age ke default.
func ResetSuccessorMinAgeMengambang() {
	successorMinAge = RefreshSuccessorMinAge
}

// Identity adalah siapa si pemanggil, hasil pembacaan token.
// Sengaja hanya berisi dua hal: apa pun selain ini harus diambil dari
// database, karena isi token tidak bisa dipercaya untuk data yang berubah.
type Identity struct {
	UserID string
	Role   string
}

type User struct {
	ID             string
	Email          string
	FullName       string
	Role           string
	IdentityNumber *string
	IsActive       bool
	CreatedAt      time.Time
}

// ---------------------------------------------------------------- context

// Tipe kunci sendiri, tidak diekspor. Kalau kuncinya berupa string biasa
// (misalnya "identity"), package lain bisa tidak sengaja memakai string yang
// sama dan saling menimpa nilai di context yang sama. Tipe privat membuat
// tabrakan itu mustahil secara kompilasi.
type ctxKey struct{}

func WithIdentity(ctx context.Context, id Identity) context.Context {
	return context.WithValue(ctx, ctxKey{}, id)
}

// IdentityFrom mengembalikan identitas pemanggil, dan false kalau request ini
// belum melewati middleware autentikasi.
func IdentityFrom(ctx context.Context) (Identity, bool) {
	id, ok := ctx.Value(ctxKey{}).(Identity)
	return id, ok
}
