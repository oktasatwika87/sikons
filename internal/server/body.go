package server

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/oktasatwika87/sikons/internal/httpx"
)

// tolakBodyTidakValid menjawab request yang body JSON-nya gagal di-decode.
//
// Pesan dari decoder menyebut nama struct Go, nama field, tipe data, dan
// posisi karakter. Itu bentuk internal: berguna untuk melacak masalah, tidak
// berguna bagi pengguna. Jadi detailnya masuk log (beserta path supaya
// ketahuan endpoint mana), dan klien hanya menerima pesan umum.
//
// Semua handler yang membaca body JSON memakai fungsi ini, supaya pola
// "detail ke log, pesan umum ke klien" tidak bisa berbeda-beda lagi antar
// handler.
func (s *Server) tolakBodyTidakValid(w http.ResponseWriter, r *http.Request, err error) {
	s.log.Warn("isi permintaan tidak valid", "path", r.URL.Path, "err", err)
	httpx.Error(w, http.StatusBadRequest, httpx.CodeValidation,
		"Isi permintaan tidak valid", nil)
}

// tolakBodySebutField sama dengan tolakBodyTidakValid, tetapi kalau error
// decode menyangkut satu field tertentu, nama field itu disebut di pesan
// (status 422). Dipakai endpoint yang sengaja memberi tahu klien field mana
// yang ditolak, misalnya PATCH aturan ketersediaan yang hanya menerima
// sebagian field.
//
// Yang dikirim ke klien hanya nama field (nama JSON yang dikirim klien
// sendiri atau yang tertulis di tag struct), tidak pernah teks error
// decoder: teks itu memuat nama struct Go dan tipe datanya.
func (s *Server) tolakBodySebutField(w http.ResponseWriter, r *http.Request, err error) {
	nama, asing, ok := fieldBermasalah(err)
	if !ok {
		s.tolakBodyTidakValid(w, r, err)
		return
	}

	s.log.Warn("isi permintaan tidak valid", "path", r.URL.Path, "err", err)
	pesan := "Nilai kolom tidak valid: " + nama
	if asing {
		pesan = "Kolom tidak diizinkan: " + nama
	}
	httpx.Error(w, http.StatusUnprocessableEntity, httpx.CodeValidation, pesan, nil)
}

// fieldBermasalah membaca nama field dari error decode.
//
//   - asing=true: field tidak dikenal struct tujuan (DisallowUnknownFields).
//   - asing=false: field dikenal, tapi tipe nilainya salah.
//   - ok=false: error tidak menyangkut satu field tertentu (JSON rusak,
//     lebih dari satu objek, body kosong atau terlalu besar).
func fieldBermasalah(err error) (nama string, asing, ok bool) {
	var errTipe *json.UnmarshalTypeError
	if errors.As(err, &errTipe) && errTipe.Field != "" {
		return errTipe.Field, false, true
	}

	// encoding/json tidak punya tipe error khusus untuk field asing; satu-
	// satunya sumber nama field adalah teks errornya, berbentuk
	// `json: unknown field "nama"`. Kalau suatu hari bentuknya berubah,
	// fungsi ini mengembalikan ok=false dan klien menerima pesan umum:
	// nama field hilang, tapi detail decoder tetap tidak bocor.
	const awalan = "json: unknown field "
	if teks := err.Error(); strings.HasPrefix(teks, awalan) {
		if nama, errKutip := strconv.Unquote(strings.TrimPrefix(teks, awalan)); errKutip == nil && nama != "" {
			return nama, true, true
		}
	}
	return "", false, false
}
