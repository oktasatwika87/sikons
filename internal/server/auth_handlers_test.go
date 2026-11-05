package server

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/oktasatwika87/sikons/internal/config"
	"github.com/oktasatwika87/sikons/internal/httpx"
)

// errDecodeUntuk menghitung error yang dihasilkan httpx.DecodeJSON untuk
// body tertentu, dengan fungsi yang sama yang dipakai handler. Test di bawah
// jadi tidak bergantung pada teks error encoding/json versi Go tertentu.
func errDecodeUntuk(t *testing.T, body string) string {
	t.Helper()
	var req registerRequest
	r := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	err := httpx.DecodeJSON(httptest.NewRecorder(), r, &req)
	if err == nil {
		t.Fatalf("body %q seharusnya gagal di-decode", body)
	}
	return err.Error()
}

// Body register yang rusak ditolak dengan pesan umum. Detail dari decoder
// hanya boleh muncul di log. Test ini tidak butuh database: handler menolak
// body sebelum menyentuh auth.Service.
func TestRegister_BodyRusakTidakMembocorkanDetailDecode(t *testing.T) {
	kasus := []struct {
		nama string
		body string
	}{
		{"field tidak dikenal", `{"email":"a@uji.local","password":"password-yang-cukup-panjang","full_name":"Penyusup","role":"admin"}`},
		{"tipe field salah", `{"email":123}`},
		{"bukan JSON", `bukan json`},
		{"lebih dari satu objek", `{}{}`},
	}

	for _, k := range kasus {
		t.Run(k.nama, func(t *testing.T) {
			detail := errDecodeUntuk(t, k.body)

			var catatan bytes.Buffer
			s := New(config.Config{Env: "test"}, Deps{
				Log: slog.New(slog.NewJSONHandler(&catatan, nil)),
			})
			rec := httptest.NewRecorder()
			s.Routes().ServeHTTP(rec, httptest.NewRequest(http.MethodPost,
				"/api/v1/auth/register", strings.NewReader(k.body)))

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, mau 400", rec.Code)
			}
			var body struct {
				Error struct {
					Code    string         `json:"code"`
					Message string         `json:"message"`
					Details map[string]any `json:"details"`
				} `json:"error"`
			}
			if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
				t.Fatalf("body bukan JSON: %v", err)
			}
			if body.Error.Code != httpx.CodeValidation {
				t.Errorf("code = %q, mau %q", body.Error.Code, httpx.CodeValidation)
			}
			if body.Error.Message != "Body request tidak valid" {
				t.Errorf("message = %q, mau pesan umum tanpa detail decode", body.Error.Message)
			}
			if len(body.Error.Details) != 0 {
				t.Errorf("details = %v, mau kosong", body.Error.Details)
			}

			// Detailnya tetap tercatat di log, supaya masalah di sisi klien
			// masih bisa dilacak.
			if !logMemuat(t, catatan.Bytes(), "register: body request tidak valid", detail) {
				t.Errorf("log tidak memuat detail decode %q:\n%s", detail, catatan.String())
			}
		})
	}
}

// logMemuat mencari satu baris log JSON dengan pesan msg dan atribut err
// yang sama persis dengan errTeks.
func logMemuat(t *testing.T, log []byte, msg, errTeks string) bool {
	t.Helper()
	for _, baris := range bytes.Split(bytes.TrimSpace(log), []byte("\n")) {
		var rekaman struct {
			Msg string `json:"msg"`
			Err string `json:"err"`
		}
		if err := json.Unmarshal(baris, &rekaman); err != nil {
			t.Fatalf("baris log bukan JSON: %q", baris)
		}
		if rekaman.Msg == msg && rekaman.Err == errTeks {
			return true
		}
	}
	return false
}
