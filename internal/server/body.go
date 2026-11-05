package server

import (
	"net/http"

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
	s.log.Warn("body request tidak valid", "path", r.URL.Path, "err", err)
	httpx.Error(w, http.StatusBadRequest, httpx.CodeValidation,
		"Body request tidak valid", nil)
}
