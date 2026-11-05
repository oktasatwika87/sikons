package server

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/oktasatwika87/sikons/internal/auth"
	"github.com/oktasatwika87/sikons/internal/config"
	"github.com/oktasatwika87/sikons/internal/httpx"
)

// Body JSON yang rusak harus ditolak dengan pesan umum di SEMUA handler yang
// membaca body. Detail dari decoder hanya boleh muncul di log.
//
// Test ini tidak butuh database. Token ditandatangani langsung dengan
// TokenIssuer (middleware hanya memeriksa tanda tangan), dan setiap handler
// menolak body sebelum menyentuh service.

// errDecodeUntuk menghitung error yang dihasilkan httpx.DecodeJSON untuk
// body tertentu ke struct tujuan yang sama dengan milik handler. Dengan
// begitu test tidak bergantung pada teks error encoding/json versi Go
// tertentu.
func errDecodeUntuk(t *testing.T, body string, tujuan any) string {
	t.Helper()
	r := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	err := httpx.DecodeJSON(httptest.NewRecorder(), r, tujuan)
	if err == nil {
		t.Fatalf("body %q seharusnya gagal di-decode", body)
	}
	return err.Error()
}

// logMemuat mencari satu baris log JSON dengan pesan msg, atribut path, dan
// atribut err yang sama persis dengan yang diharapkan.
func logMemuat(t *testing.T, log []byte, msg, path, errTeks string) bool {
	t.Helper()
	for _, baris := range bytes.Split(bytes.TrimSpace(log), []byte("\n")) {
		var rekaman struct {
			Msg  string `json:"msg"`
			Path string `json:"path"`
			Err  string `json:"err"`
		}
		if err := json.Unmarshal(baris, &rekaman); err != nil {
			t.Fatalf("baris log bukan JSON: %q", baris)
		}
		if rekaman.Msg == msg && rekaman.Path == path && rekaman.Err == errTeks {
			return true
		}
	}
	return false
}

func TestBodyRusak_TidakMembocorkanDetailDecode(t *testing.T) {
	tokens, err := auth.NewTokenIssuer(secretUji, 15*time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	tokenUntuk := func(peran string) string {
		t.Helper()
		token, _, err := tokens.Issue(auth.Identity{
			UserID: "11111111-1111-1111-1111-111111111111", Role: peran,
		})
		if err != nil {
			t.Fatal(err)
		}
		return token
	}

	const idBooking = "22222222-2222-2222-2222-222222222222"
	endpoint := []struct {
		metode string
		path   string
		peran  string // kosong = endpoint publik
		tujuan func() any
		// salahTipe mengisi field yang ADA di struct dengan tipe yang
		// salah, supaya decoder gagal karena tipe, bukan karena field asing.
		salahTipe string
	}{
		{http.MethodPost, "/api/v1/auth/register", "", func() any { return &registerRequest{} }, `{"email":123}`},
		{http.MethodPost, "/api/v1/auth/login", "", func() any { return &loginRequest{} }, `{"email":123}`},
		{http.MethodPost, "/api/v1/availability-rules", auth.RoleLecturer, func() any { return &createRuleRequest{} }, `{"day_of_week":"senin"}`},
		{http.MethodPost, "/api/v1/availability-exceptions", auth.RoleLecturer, func() any { return &createExceptionRequest{} }, `{"is_full_day":"ya"}`},
		{http.MethodPost, "/api/v1/bookings", auth.RoleStudent, func() any { return &createBookingRequest{} }, `{"slot_id":123}`},
		{http.MethodPatch, "/api/v1/bookings/" + idBooking + "/cancel", auth.RoleStudent, func() any { return &cancelBookingRequest{} }, `{"reason":123}`},
		{http.MethodPatch, "/api/v1/bookings/" + idBooking + "/complete", auth.RoleLecturer, func() any { return &completeBookingRequest{} }, `{"lecturer_note":123}`},
	}

	for _, e := range endpoint {
		bodies := []struct {
			nama string
			body string
		}{
			{"field tidak dikenal", `{"role":"admin"}`},
			{"tipe field salah", e.salahTipe},
			{"bukan JSON", `bukan json`},
			{"lebih dari satu objek", `{}{}`},
		}
		for _, b := range bodies {
			t.Run(strings.TrimPrefix(e.path, "/")+"/"+b.nama, func(t *testing.T) {
				detail := errDecodeUntuk(t, b.body, e.tujuan())

				var catatan bytes.Buffer
				s := New(config.Config{Env: "test"}, Deps{
					Tokens: tokens,
					Log:    slog.New(slog.NewJSONHandler(&catatan, nil)),
				})
				r := httptest.NewRequest(e.metode, e.path, strings.NewReader(b.body))
				if e.peran != "" {
					r.Header.Set("Authorization", "Bearer "+tokenUntuk(e.peran))
				}
				rec := httptest.NewRecorder()
				s.Routes().ServeHTTP(rec, r)

				if rec.Code != http.StatusBadRequest {
					t.Fatalf("status = %d, mau 400; body = %s", rec.Code, rec.Body.String())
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
				if body.Error.Message != "Isi permintaan tidak valid" {
					t.Errorf("message = %q, mau pesan umum tanpa detail decode", body.Error.Message)
				}
				if len(body.Error.Details) != 0 {
					t.Errorf("details = %v, mau kosong", body.Error.Details)
				}

				// Detailnya tetap tercatat di log, supaya masalah di sisi
				// klien masih bisa dilacak.
				if !logMemuat(t, catatan.Bytes(), "isi permintaan tidak valid", e.path, detail) {
					t.Errorf("log tidak memuat detail decode %q:\n%s", detail, catatan.String())
				}
			})
		}
	}
}

// PATCH aturan ketersediaan sengaja menyebut nama field yang ditolak, tapi
// teks error decoder (nama struct Go updateRuleRequest, tipe data) tidak
// boleh ikut terkirim. Error yang tidak menyangkut satu field dijawab dengan
// pesan umum seperti handler lain.
func TestPatchAturan_SebutFieldTanpaDetailDecoder(t *testing.T) {
	tokens, err := auth.NewTokenIssuer(secretUji, 15*time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	token, _, err := tokens.Issue(auth.Identity{
		UserID: "11111111-1111-1111-1111-111111111111", Role: auth.RoleLecturer,
	})
	if err != nil {
		t.Fatal(err)
	}
	const path = "/api/v1/availability-rules/33333333-3333-3333-3333-333333333333"

	kasus := []struct {
		nama   string
		body   string
		status int
		pesan  string
	}{
		{"field tidak diizinkan", `{"start_time":"10:00"}`, http.StatusUnprocessableEntity, "Field tidak diizinkan: start_time"},
		{"tipe effective_to salah", `{"effective_to":5}`, http.StatusUnprocessableEntity, "Nilai field tidak valid: effective_to"},
		{"tipe is_active salah", `{"is_active":"ya"}`, http.StatusUnprocessableEntity, "Nilai field tidak valid: is_active"},
		{"bukan JSON", `bukan json`, http.StatusBadRequest, "Isi permintaan tidak valid"},
		{"lebih dari satu objek", `{}{}`, http.StatusBadRequest, "Isi permintaan tidak valid"},
	}

	for _, k := range kasus {
		t.Run(k.nama, func(t *testing.T) {
			detail := errDecodeUntuk(t, k.body, &updateRuleRequest{})

			var catatan bytes.Buffer
			s := New(config.Config{Env: "test"}, Deps{
				Tokens: tokens,
				Log:    slog.New(slog.NewJSONHandler(&catatan, nil)),
			})
			r := httptest.NewRequest(http.MethodPatch, path, strings.NewReader(k.body))
			r.Header.Set("Authorization", "Bearer "+token)
			rec := httptest.NewRecorder()
			s.Routes().ServeHTTP(rec, r)

			if rec.Code != k.status {
				t.Fatalf("status = %d, mau %d; body = %s", rec.Code, k.status, rec.Body.String())
			}
			mentah := rec.Body.String()
			for _, terlarang := range []string{"updateRuleRequest", "json:", "Go struct", "of type", "unmarshal"} {
				if strings.Contains(mentah, terlarang) {
					t.Errorf("response membocorkan %q: %s", terlarang, mentah)
				}
			}

			var body struct {
				Error struct {
					Code    string `json:"code"`
					Message string `json:"message"`
				} `json:"error"`
			}
			if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
				t.Fatalf("body bukan JSON: %v", err)
			}
			if body.Error.Code != httpx.CodeValidation {
				t.Errorf("code = %q, mau %q", body.Error.Code, httpx.CodeValidation)
			}
			if body.Error.Message != k.pesan {
				t.Errorf("message = %q, mau %q", body.Error.Message, k.pesan)
			}
			if !logMemuat(t, catatan.Bytes(), "isi permintaan tidak valid", path, detail) {
				t.Errorf("log tidak memuat detail decode %q:\n%s", detail, catatan.String())
			}
		})
	}
}
