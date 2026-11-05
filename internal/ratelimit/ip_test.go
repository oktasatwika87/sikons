package ratelimit

import (
	"net/http/httptest"
	"testing"
)

func TestIPKlien(t *testing.T) {
	kasus := []struct {
		nama         string
		remoteAddr   string
		xff          []string // tiap elemen satu baris header
		percayaProxy bool
		mau          string
	}{
		{
			nama:       "tanpa proxy: RemoteAddr tanpa port",
			remoteAddr: "198.51.100.9:5555",
			mau:        "198.51.100.9",
		},
		{
			nama:       "tanpa proxy: X-Forwarded-For diabaikan",
			remoteAddr: "198.51.100.9:5555",
			xff:        []string{"203.0.113.7"},
			mau:        "198.51.100.9",
		},
		{
			nama:         "proxy dipercaya: entri paling kanan",
			remoteAddr:   "172.18.0.5:40000",
			xff:          []string{"1.1.1.1, 203.0.113.7"},
			percayaProxy: true,
			mau:          "203.0.113.7",
		},
		{
			nama:         "proxy dipercaya: beberapa baris header, ambil ujung baris terakhir",
			remoteAddr:   "172.18.0.5:40000",
			xff:          []string{"1.1.1.1", "8.8.8.8, 203.0.113.7"},
			percayaProxy: true,
			mau:          "203.0.113.7",
		},
		{
			nama:         "proxy dipercaya: header tidak ada, pakai RemoteAddr",
			remoteAddr:   "172.18.0.5:40000",
			percayaProxy: true,
			mau:          "172.18.0.5",
		},
		{
			nama:         "proxy dipercaya: entri paling kanan bukan IP, pakai RemoteAddr",
			remoteAddr:   "172.18.0.5:40000",
			xff:          []string{"203.0.113.7, bukan-ip"},
			percayaProxy: true,
			mau:          "172.18.0.5",
		},
		{
			// Entri kiri yang sah TIDAK dipakai sebagai cadangan: entri itu
			// berasal dari klien.
			nama:         "proxy dipercaya: entri paling kanan kosong, pakai RemoteAddr",
			remoteAddr:   "172.18.0.5:40000",
			xff:          []string{"203.0.113.7, "},
			percayaProxy: true,
			mau:          "172.18.0.5",
		},
		{
			nama:         "proxy dipercaya: entri dengan port",
			remoteAddr:   "172.18.0.5:40000",
			xff:          []string{"203.0.113.7:51234"},
			percayaProxy: true,
			mau:          "203.0.113.7",
		},
		{
			nama:       "IPv6 dengan port",
			remoteAddr: "[2001:db8::1]:443",
			mau:        "2001:db8::1",
		},
		{
			nama:         "IPv4 dibungkus IPv6 disamakan dengan IPv4",
			remoteAddr:   "172.18.0.5:40000",
			xff:          []string{"::ffff:203.0.113.7"},
			percayaProxy: true,
			mau:          "203.0.113.7",
		},
		{
			nama:       "RemoteAddr bukan IP dipakai apa adanya",
			remoteAddr: "@",
			mau:        "@",
		},
	}

	for _, k := range kasus {
		t.Run(k.nama, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/api/v1/auth/login", nil)
			r.RemoteAddr = k.remoteAddr
			for _, v := range k.xff {
				r.Header.Add("X-Forwarded-For", v)
			}

			if got := IPKlien(r, k.percayaProxy); got != k.mau {
				t.Errorf("IPKlien = %q, mau %q", got, k.mau)
			}
		})
	}
}
