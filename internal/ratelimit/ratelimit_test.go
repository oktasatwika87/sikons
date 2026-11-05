package ratelimit

import (
	"sync"
	"testing"
	"time"
)

// jamPalsu adalah jam yang hanya bergerak kalau disuruh. Semua test di paket
// ini memakainya, jadi hasilnya tidak bergantung pada kecepatan mesin dan
// tidak ada time.Sleep.
type jamPalsu struct {
	mu sync.Mutex
	t  time.Time
}

func jamBaru() *jamPalsu {
	return &jamPalsu{t: time.Date(2026, 9, 14, 8, 0, 0, 0, time.UTC)}
}

func (j *jamPalsu) Now() time.Time {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.t
}

func (j *jamPalsu) Maju(d time.Duration) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.t = j.t.Add(d)
}

// jumlahKunci membaca isi map tanpa balapan, khusus untuk test penyapuan.
func (l *Limiter) jumlahKunci() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.catatan)
}

func TestIzinkan_BatasTepat(t *testing.T) {
	jam := jamBaru()
	l := New(3, time.Minute, jam)

	for i := 1; i <= 3; i++ {
		if ok, _ := l.Izinkan("203.0.113.7"); !ok {
			t.Fatalf("permintaan ke-%d ditolak, padahal batasnya 3", i)
		}
	}

	ok, tunggu := l.Izinkan("203.0.113.7")
	if ok {
		t.Fatal("permintaan ke-4 diizinkan, padahal batasnya 3")
	}
	// Ketiga permintaan terjadi di detik yang sama, jadi tempat pertama baru
	// kosong satu jendela penuh kemudian.
	if tunggu != time.Minute {
		t.Errorf("tunggu = %v, mau %v", tunggu, time.Minute)
	}
}

func TestIzinkan_ResetSetelahJendelaLewat(t *testing.T) {
	jam := jamBaru()
	l := New(3, time.Minute, jam)

	for i := 0; i < 3; i++ {
		l.Izinkan("203.0.113.7")
	}

	// Satu nanodetik sebelum jendela habis: masih ditolak.
	jam.Maju(time.Minute - time.Nanosecond)
	if ok, tunggu := l.Izinkan("203.0.113.7"); ok {
		t.Fatal("diizinkan sebelum jendela habis")
	} else if tunggu != time.Nanosecond {
		t.Errorf("tunggu = %v, mau 1ns", tunggu)
	}

	// Tepat di ujung jendela: semua tempat kosong lagi, dan batasnya utuh.
	jam.Maju(time.Nanosecond)
	for i := 1; i <= 3; i++ {
		if ok, _ := l.Izinkan("203.0.113.7"); !ok {
			t.Fatalf("setelah jendela lewat, permintaan ke-%d ditolak", i)
		}
	}
	if ok, _ := l.Izinkan("203.0.113.7"); ok {
		t.Fatal("setelah reset, permintaan ke-4 tetap harus ditolak")
	}
}

// Jendela geser: rentang satu menit mana pun tidak boleh berisi lebih dari
// batas, dan lama tunggu dihitung dari entri tertua, bukan dari awal menit.
func TestIzinkan_JendelaGeserDihitungDariEntriTertua(t *testing.T) {
	jam := jamBaru()
	l := New(3, time.Minute, jam)

	l.Izinkan("203.0.113.7") // 08:00:00
	jam.Maju(10 * time.Second)
	l.Izinkan("203.0.113.7") // 08:00:10
	jam.Maju(10 * time.Second)
	l.Izinkan("203.0.113.7") // 08:00:20

	jam.Maju(10 * time.Second) // 08:00:30
	if ok, tunggu := l.Izinkan("203.0.113.7"); ok {
		t.Fatal("permintaan ke-4 dalam satu menit diizinkan")
	} else if tunggu != 30*time.Second {
		t.Errorf("tunggu = %v, mau 30s (entri 08:00:00 keluar di 08:01:00)", tunggu)
	}

	// 08:01:00: hanya entri 08:00:00 yang keluar, jadi tepat satu tempat.
	jam.Maju(30 * time.Second)
	if ok, _ := l.Izinkan("203.0.113.7"); !ok {
		t.Fatal("di 08:01:00 satu tempat seharusnya sudah kosong")
	}
	if ok, tunggu := l.Izinkan("203.0.113.7"); ok {
		t.Fatal("di 08:01:00 hanya satu tempat yang kosong, bukan dua")
	} else if tunggu != 10*time.Second {
		t.Errorf("tunggu = %v, mau 10s (entri 08:00:10 keluar di 08:01:10)", tunggu)
	}
}

func TestIzinkan_KunciBerbedaTerpisah(t *testing.T) {
	l := New(2, time.Minute, jamBaru())

	l.Izinkan("203.0.113.7")
	l.Izinkan("203.0.113.7")
	if ok, _ := l.Izinkan("203.0.113.7"); ok {
		t.Fatal("kunci pertama seharusnya sudah habis")
	}

	for i := 1; i <= 2; i++ {
		if ok, _ := l.Izinkan("198.51.100.20"); !ok {
			t.Fatalf("kunci kedua ikut terkena batas kunci pertama (permintaan ke-%d)", i)
		}
	}
}

// Penolakan tidak memperpanjang hukuman: klien yang terus mencoba selama
// ditolak tetap bebas lagi tepat satu jendela setelah permintaan yang
// diterima.
func TestIzinkan_PermintaanDitolakTidakDicatat(t *testing.T) {
	jam := jamBaru()
	l := New(2, time.Minute, jam)

	l.Izinkan("203.0.113.7")
	l.Izinkan("203.0.113.7")
	for i := 0; i < 50; i++ {
		jam.Maju(time.Second)
		l.Izinkan("203.0.113.7")
	}

	// 08:00:50 sekarang; entri yang diterima ada di 08:00:00.
	jam.Maju(10 * time.Second)
	if ok, _ := l.Izinkan("203.0.113.7"); !ok {
		t.Fatal("penolakan ikut dicatat: klien tidak pernah bebas selama terus mencoba")
	}
}

func TestSapu_KunciLamaDibuang(t *testing.T) {
	jam := jamBaru()
	l := New(5, time.Minute, jam)

	for _, ip := range []string{"192.0.2.1", "192.0.2.2", "192.0.2.3", "192.0.2.4"} {
		l.Izinkan(ip)
	}
	if n := l.jumlahKunci(); n != 4 {
		t.Fatalf("jumlah kunci = %d, mau 4", n)
	}

	// Setelah satu jendela, keempat IP tadi tidak punya catatan yang
	// berlaku lagi. Permintaan berikutnya (dari IP mana pun) memicu
	// penyapuan.
	jam.Maju(time.Minute)
	l.Izinkan("198.51.100.20")

	if n := l.jumlahKunci(); n != 1 {
		t.Errorf("jumlah kunci setelah penyapuan = %d, mau 1", n)
	}
}

func TestSapu_KunciYangMasihAktifTidakDibuang(t *testing.T) {
	jam := jamBaru()
	l := New(5, time.Minute, jam)

	l.Izinkan("192.0.2.1")     // 08:00:00, kedaluwarsa di 08:01:00
	jam.Maju(30 * time.Second) // 08:00:30
	l.Izinkan("192.0.2.2")     // kedaluwarsa di 08:01:30

	jam.Maju(30 * time.Second) // 08:01:00, penyapuan pertama
	l.Izinkan("198.51.100.20")

	if n := l.jumlahKunci(); n != 2 {
		t.Errorf("jumlah kunci = %d, mau 2 (192.0.2.2 masih aktif, 192.0.2.1 dibuang)", n)
	}
}

// Dijalankan dengan -race di CI. Seratus goroutine berebut kunci yang sama;
// yang lolos harus tepat sebanyak batas, tidak lebih satu pun.
func TestIzinkan_ParalelTidakMelebihiBatas(t *testing.T) {
	const batas = 10
	l := New(batas, time.Minute, jamBaru())

	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		lolos int
	)
	mulai := make(chan struct{})
	for i := 0; i < 100; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-mulai
			if ok, _ := l.Izinkan("203.0.113.7"); ok {
				mu.Lock()
				lolos++
				mu.Unlock()
			}
		}()
	}
	close(mulai)
	wg.Wait()

	if lolos != batas {
		t.Errorf("yang lolos = %d, mau tepat %d", lolos, batas)
	}
}

func TestNew_ArgumenTidakMasukAkalPanic(t *testing.T) {
	kasus := []struct {
		nama    string
		batas   int
		jendela time.Duration
	}{
		{"batas nol", 0, time.Minute},
		{"jendela nol", 1, 0},
		{"jendela negatif", 1, -time.Second},
	}
	for _, k := range kasus {
		t.Run(k.nama, func(t *testing.T) {
			defer func() {
				if recover() == nil {
					t.Error("New seharusnya panic")
				}
			}()
			New(k.batas, k.jendela, jamBaru())
		})
	}
}
