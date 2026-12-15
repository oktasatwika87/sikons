package demo

import "time"

// Aturan hari untuk data demo.
//
// "Hari kerja" = Senin sampai Jumat di zona kampus. Hari libur nasional tetap
// dihitung hari kerja, karena datanya tidak ada di database.

// isHariKerja membalas true kalau t jatuh di hari kerja.
func isHariKerja(t time.Time) bool {
	switch t.Weekday() {
	case time.Saturday, time.Sunday:
		return false
	}
	return true
}

// hariKerjaBerikut mengembalikan hari kerja pertama yang lebih besar dari t.
func hariKerjaBerikut(t time.Time) time.Time {
	for {
		t = t.AddDate(0, 0, 1)
		if isHariKerja(t) {
			return t
		}
	}
}

// hariKerjaSejajar mengembalikan t kalau t sudah hari kerja, kalau tidak
// hari kerja berikutnya.
func hariKerjaSejajar(t time.Time) time.Time {
	if isHariKerja(t) {
		return t
	}
	return hariKerjaBerikut(t)
}

// mundur mengembalikan hari kerja ke-n sebelum hari ini.
//
// Contoh: hari ini Senin, mundur(1) = Jumat minggu lalu.
func mundur(hariIni time.Time, n int) time.Time {
	t := hariIni
	for hitung := 0; ; {
		t = t.AddDate(0, 0, -1)
		if !isHariKerja(t) {
			continue
		}
		hitung++
		if hitung == n {
			return t
		}
	}
}

// maju mengembalikan hari kerja ke-n setelah maju(0).
//
// maju(0) = hari ini kalau hari kerja, kalau bukan hari kerja berikutnya.
// maju(1) = satu hari kerja setelah maju(0), dan seterusnya.
func maju(hariIni time.Time, n int) time.Time {
	t := hariKerjaSejajar(hariIni)
	for i := 0; i < n; i++ {
		t = hariKerjaBerikut(t)
	}
	return t
}

// jamDi menggabungkan tanggal dan jam dinding "HH:MM" di zona waktu yang
// diberikan.
func jamDi(tanggal time.Time, jam string, tz *time.Location) time.Time {
	parsed, err := time.Parse("15:04", jam)
	if err != nil {
		// Data demo ini ditulis tangan, jadi jam yang tidak valid adalah
		// kesalahan programmer. Panggilannya selalu memakai literal yang
		// sudah dicek di tabel.
		panic("jam demo tidak valid: " + jam)
	}
	return time.Date(tanggal.Year(), tanggal.Month(), tanggal.Day(),
		parsed.Hour(), parsed.Minute(), 0, 0, tz)
}
