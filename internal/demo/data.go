package demo

import "github.com/oktasatwika87/sikons/internal/seed"

// Data contoh untuk database demo.
//
// Dua kelompok:
//
//   - Konsultasi masa lalu: memberi dashboard dosen riwayat yang nyata,
//     termasuk sesi yang perlu ditandai (no-show) dan yang dibatalkan.
//   - Konsultasi masa depan: memberi pengunjung akun mahasiswa yang punya
//     jadwal nyata, sehingga tombol pemesanan di web bisa dicoba.
//
// Jam semua kolom "jam" adalah jam dinding zona kampus.

// konsultasiLampau adalah satu konsultasi yang sudah lewat.
//
// Slot dan barisnya ditulis langsung lewat SQL, bukan lewat layanan
// booking: layanan booking menolak memesan waktu yang sudah lampau.
type konsultasiLampau struct {
	kode      string
	dosen     string
	mahasiswa string
	mundur    int
	jam       string
	status    string
	topik     string
	deskripsi string

	// catatanDosen diisi untuk konsultasi yang sudah selesai.
	catatanDosen string

	// batalkan menandai konsultasi yang dibatalkan mahasiswa.
	batalkan bool
	// jamDibatalkan adalah berapa jam sebelum mulai dibatalkan.
	jamDibatalkan int
	// alasanBatal diisi kalau konsultasi dibatalkan.
	alasanBatal string
}

// konsultasiMendatang adalah satu konsultasi yang akan datang.
//
// Dibuat lewat layanan booking supaya status slot, kunci baris, notifikasi
// pengingat, dan batas tiga konsultasi aktif berjalan seperti pemakaian asli.
type konsultasiMendatang struct {
	kode      string
	dosen     string
	mahasiswa string
	maju      int
	jam       string
	topik     string
	deskripsi string
}

// Daftar konsultasi masa lalu.
var daftarLampau = []konsultasiLampau{
	{
		kode:         "L1",
		dosen:        seed.EmailDosenBudi,
		mahasiswa:    seed.EmailMahasiswaAni,
		mundur:       3,
		jam:          "10:00",
		status:       "completed",
		topik:        "Judul skripsi",
		catatanDosen: "Judul disetujui. Lanjut susun bab 1 dan bab 2.",
	},
	{
		kode:         "L2",
		dosen:        seed.EmailDosenBudi,
		mahasiswa:    seed.EmailMahasiswaDedi,
		mundur:       5,
		jam:          "13:00",
		status:       "completed",
		topik:        "Konsultasi KRS semester 7",
		catatanDosen: "Ambil dua mata kuliah pilihan semester ini.",
	},
	{
		kode:      "L3",
		dosen:     seed.EmailDosenBudi,
		mahasiswa: seed.EmailMahasiswaRina,
		mundur:    4,
		jam:       "09:30",
		status:    "no_show",
		topik:     "Nilai UTS",
	},
	{
		kode:          "L4",
		dosen:         seed.EmailDosenBudi,
		mahasiswa:     seed.EmailMahasiswaDedi,
		mundur:        2,
		jam:           "14:00",
		status:        "cancelled",
		topik:         "Revisi laporan KP",
		batalkan:      true,
		jamDibatalkan: 26,
		alasanBatal:   "Bentrok jadwal kuliah",
	},
	{
		kode:      "L5",
		dosen:     seed.EmailDosenBudi,
		mahasiswa: seed.EmailMahasiswaAni,
		mundur:    1,
		jam:       "10:00",
		status:    "confirmed",
		topik:     "Bimbingan bab 2",
		deskripsi: "Draf bab 2 sudah saya kirim lewat email.",
	},
	{
		kode:      "L6",
		dosen:     seed.EmailDosenBudi,
		mahasiswa: seed.EmailMahasiswaRina,
		mundur:    1,
		jam:       "13:30",
		status:    "confirmed",
		topik:     "Konsultasi magang",
	},
	{
		kode:         "L7",
		dosen:        seed.EmailDosenSiti,
		mahasiswa:    seed.EmailMahasiswaAni,
		mundur:       6,
		jam:          "11:00",
		status:       "completed",
		topik:        "Rancangan basis data",
		catatanDosen: "Tambahkan relasi tabel jadwal dan ruang.",
	},
	{
		kode:          "L8",
		dosen:         seed.EmailDosenSiti,
		mahasiswa:     seed.EmailMahasiswaAni,
		mundur:        3,
		jam:           "13:00",
		status:        "cancelled",
		topik:         "Diskusi topik tugas akhir",
		batalkan:      true,
		jamDibatalkan: 30,
		alasanBatal:   "Topik mau diganti",
	},
}

// Daftar konsultasi masa depan.
var daftarMendatang = []konsultasiMendatang{
	{
		kode:      "M1",
		dosen:     seed.EmailDosenBudi,
		mahasiswa: seed.EmailMahasiswaDedi,
		maju:      0,
		jam:       "13:00",
		topik:     "Bimbingan proposal",
	},
	{
		kode:      "M2",
		dosen:     seed.EmailDosenBudi,
		mahasiswa: seed.EmailMahasiswaRina,
		maju:      1,
		jam:       "09:00",
		topik:     "Rencana studi",
	},
	{
		kode:      "M3",
		dosen:     seed.EmailDosenBudi,
		mahasiswa: seed.EmailMahasiswaAni,
		maju:      2,
		jam:       "10:00",
		topik:     "Bimbingan bab 3 skripsi",
		deskripsi: "Mau bahas revisi kerangka teori dan daftar pustaka.",
	},
	{
		kode:      "M4",
		dosen:     seed.EmailDosenSiti,
		mahasiswa: seed.EmailMahasiswaDedi,
		maju:      1,
		jam:       "09:30",
		topik:     "Konsultasi kerja praktik",
	},
	{
		kode:      "M5",
		dosen:     seed.EmailDosenSiti,
		mahasiswa: seed.EmailMahasiswaRina,
		maju:      2,
		jam:       "14:00",
		topik:     "Periksa kuesioner penelitian",
	},
}
