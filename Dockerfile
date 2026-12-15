# Image backend SIKONS: satu image berisi empat biner (api, worker,
# generate-slots, demo). Biner mana yang jalan dipilih lewat `command` di
# compose, jadi keempatnya selalu dibangun dari kode yang sama persis.
#
#   docker build -t sikons-api .
#   docker run --rm sikons-api                          # api (bawaan)
#   docker run --rm sikons-api /usr/local/bin/worker    # worker reminder
#   docker run --rm sikons-api /usr/local/bin/demo      # reset database demo
#
# Migrasi database TIDAK ada di image ini. Migrasi tetap dijalankan dengan
# image migrate/migrate seperti di docker-compose.yml dev (lihat Makefile).

# ---------------------------------------------------------------- build
# Versi Go mengikuti baris `go` di go.mod. Image golang memasang
# GOTOOLCHAIN=local, jadi kalau versinya lebih tua dari go.mod, build gagal
# dengan jelas alih-alih diam-diam mengunduh toolchain lain.
FROM golang:1.27-alpine AS build
WORKDIR /src

# go.mod dan go.sum disalin lebih dulu supaya lapisan unduhan modul bisa
# dipakai ulang: selama dependensi tidak berubah, mengubah kode tidak
# memicu unduhan ulang.
COPY go.mod go.sum ./
RUN go mod download

COPY cmd ./cmd
COPY internal ./internal

# CGO_ENABLED=0: biner statis murni Go, tidak butuh libc, sehingga bisa
#   jalan di image distroless static yang tidak berisi apa-apa selain
#   sertifikat CA dan data zona waktu.
# -tags timetzdata: data zona waktu ikut ditanam di biner. Asia/Jakarta
#   (CAMPUS_TIMEZONE) tetap bisa dimuat walaupun image dasarnya berganti
#   ke yang tidak punya /usr/share/zoneinfo.
# -trimpath: path direktori mesin build tidak ikut tertulis di biner.
# -ldflags "-s -w": tabel simbol dan info debug dibuang, biner lebih kecil.
ENV CGO_ENABLED=0 GOOS=linux
RUN for cmd in api worker generate-slots demo; do \
      go build -trimpath -tags timetzdata -ldflags="-s -w" \
        -o "/out/$cmd" "./cmd/$cmd" || exit 1; \
    done

# ---------------------------------------------------------------- runtime
# distroless static: tanpa shell dan tanpa pengelola paket, jadi kalau api
# berhasil dibobol pun tidak ada alat yang bisa dipakai di dalamnya. Berisi
# sertifikat CA (worker memanggil API Resend lewat HTTPS) dan data zona
# waktu. Tag :nonroot menjalankan proses sebagai uid 65532, bukan root.
FROM gcr.io/distroless/static-debian13:nonroot

COPY --from=build /out/api /out/worker /out/generate-slots /out/demo /usr/local/bin/

USER nonroot:nonroot
EXPOSE 8080
CMD ["/usr/local/bin/api"]
