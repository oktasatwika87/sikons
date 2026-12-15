package main

import "testing"

// TestPastikanModeDemo mengunci aturan: DEMO_MODE harus persis "true".
//
// Perintah demo menghapus semua data di DATABASE_URL, jadi penanda nyala
// tidak boleh menerima bentuk lain. "TRUE" ditolak, bukan dianggap sama
// dengan "true": kalau suatu saat nanti orang menulis "True" di file env
// server, lebih baik demo berhenti dengan pesan jelas daripada menghapus
// isi database tanpa sengaja.
func TestPastikanModeDemo(t *testing.T) {
	kasus := []struct {
		nilai string
		lolos bool
	}{
		{nilai: "", lolos: false},
		{nilai: "false", lolos: false},
		{nilai: "TRUE", lolos: false},
		{nilai: "true", lolos: true},
	}

	for _, k := range kasus {
		err := pastikanModeDemo(func(string) string { return k.nilai })
		if k.lolos && err != nil {
			t.Errorf("DEMO_MODE %q: err = %v, mau tidak ada error", k.nilai, err)
		}
		if !k.lolos && err == nil {
			t.Errorf("DEMO_MODE %q: err = nil, mau ditolak", k.nilai)
		}
	}
}
