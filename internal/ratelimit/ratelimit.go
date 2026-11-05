// Package ratelimit membatasi jumlah permintaan per kunci (di SIKONS: per IP
// klien) dalam satu jendela waktu.
//
// Semua hitungan disimpan di memori proses, jadi hanya benar untuk SATU
// instance api. Kalau suatu hari api dijalankan lebih dari satu replika,
// tiap replika menghitung sendiri-sendiri dan batas efektifnya ikut
// berlipat. Saat itu penyimpanannya harus pindah ke tempat bersama, misalnya
// Postgres atau Redis.
package ratelimit

import (
	"sync"
	"time"
)

// Jam adalah sumber waktu limiter. Dijadikan interface supaya test bisa
// memajukan waktu sendiri secara pasti, tanpa time.Sleep dan tanpa
// bergantung pada jam mesin.
type Jam interface {
	Now() time.Time
}

// JamSistem memakai jam asli mesin. Inilah yang dipakai di produksi.
type JamSistem struct{}

// Now mengembalikan waktu sekarang menurut mesin.
func (JamSistem) Now() time.Time { return time.Now() }

// Limiter menerapkan jendela geser berbasis catatan waktu: untuk setiap
// kunci disimpan waktu permintaan yang DITERIMA selama satu jendela
// terakhir. Permintaan baru ditolak kalau catatan itu sudah berisi `batas`
// entri.
//
// Kenapa bukan jendela tetap (hitungan dinolkan tiap menit bulat): jendela
// tetap punya celah di pergantian jendela. Penyerang bisa mengirim 10
// percobaan di detik ke-59 lalu 10 lagi di detik ke-61, jadi 20 percobaan
// dalam 2 detik padahal batasnya "10 per menit". Dengan jendela geser,
// rentang satu menit mana pun tidak pernah berisi lebih dari 10.
//
// Harganya memori: paling banyak `batas` nilai waktu per kunci. Batas di
// SIKONS cuma puluhan, jadi murah.
type Limiter struct {
	batas   int
	jendela time.Duration
	jam     Jam

	mu      sync.Mutex
	catatan map[string][]time.Time
	// sapuBerikut adalah waktu paling awal penyapuan kunci lama boleh
	// dijalankan lagi.
	sapuBerikut time.Time
}

// New membuat limiter yang mengizinkan paling banyak `batas` permintaan per
// kunci dalam rentang `jendela`. jam boleh nil, artinya jam sistem.
//
// Argumen yang tidak masuk akal membuat panic, bukan error: nilai ini
// konstanta di kode, jadi kesalahannya adalah bug programmer yang harus
// ketahuan saat start, bukan kondisi yang perlu ditangani pemanggil.
func New(batas int, jendela time.Duration, jam Jam) *Limiter {
	if batas < 1 {
		panic("ratelimit: batas minimal 1")
	}
	if jendela <= 0 {
		panic("ratelimit: jendela harus lebih dari nol")
	}
	if jam == nil {
		jam = JamSistem{}
	}
	return &Limiter{
		batas:   batas,
		jendela: jendela,
		jam:     jam,
		catatan: make(map[string][]time.Time),
	}
}

// Izinkan mencatat satu permintaan untuk kunci. Kalau batas sudah tercapai,
// permintaan TIDAK dicatat, dan nilai kedua adalah lama tunggu sampai satu
// tempat kosong lagi (untuk header Retry-After).
//
// Permintaan yang ditolak sengaja tidak dicatat. Kalau ikut dicatat, klien
// yang terus mencoba tidak akan pernah lolos lagi selama dia terus mencoba,
// padahal tujuannya membatasi laju, bukan mengunci orang selamanya.
func (l *Limiter) Izinkan(kunci string) (bool, time.Duration) {
	sekarang := l.jam.Now()

	l.mu.Lock()
	defer l.mu.Unlock()

	l.sapuKalauWaktunya(sekarang)

	daftar := l.masihBerlaku(l.catatan[kunci], sekarang)
	if len(daftar) >= l.batas {
		l.catatan[kunci] = daftar
		// Entri tertua adalah yang paling dulu keluar dari jendela; begitu
		// dia keluar, ada satu tempat kosong.
		return false, daftar[0].Add(l.jendela).Sub(sekarang)
	}

	l.catatan[kunci] = append(daftar, sekarang)
	return true, 0
}

// masihBerlaku membuang catatan yang sudah keluar dari jendela. Catatan
// selalu urut dari yang tertua karena hanya pernah ditambah di ujung, jadi
// cukup maju dari depan sampai ketemu entri yang masih berlaku.
//
// Entri pada waktu t menempati jendela sampai t+jendela, tidak termasuk
// titik itu sendiri: tepat di t+jendela tempatnya sudah kosong lagi.
func (l *Limiter) masihBerlaku(daftar []time.Time, sekarang time.Time) []time.Time {
	i := 0
	for i < len(daftar) && !sekarang.Before(daftar[i].Add(l.jendela)) {
		i++
	}
	return daftar[i:]
}

// sapuKalauWaktunya menghapus kunci yang semua catatannya sudah kedaluwarsa.
// Tanpa ini, setiap IP yang pernah mampir sekali akan tinggal di map
// selamanya dan memori api terus tumbuh.
//
// Penyapuan dilakukan sambil jalan, paling sering sekali per jendela, bukan
// oleh goroutine terpisah. Akibatnya tidak ada goroutine yang harus
// dihentikan saat test atau saat server mati, dan waktunya tetap mengikuti
// jam yang diinjeksi.
func (l *Limiter) sapuKalauWaktunya(sekarang time.Time) {
	if sekarang.Before(l.sapuBerikut) {
		return
	}
	for kunci, daftar := range l.catatan {
		// Cukup lihat entri terbaru: kalau yang terbaru pun sudah lewat,
		// semua yang lebih tua pasti juga.
		if len(daftar) == 0 || !sekarang.Before(daftar[len(daftar)-1].Add(l.jendela)) {
			delete(l.catatan, kunci)
		}
	}
	l.sapuBerikut = sekarang.Add(l.jendela)
}
