# Perintah-perintah yang sering dipakai. Ditulis di Makefile supaya tidak ada
# perintah panjang yang cuma hidup di riwayat terminal dan hilang saat ganti
# laptop, dan supaya CI nanti menjalankan perintah yang PERSIS SAMA dengan
# yang kamu jalankan di lokal.

# Tanda minus di depan: kalau .env belum ada, make tetap jalan (dan target
# `help` tetap bisa dipakai) alih-alih mati dengan error yang membingungkan.
-include .env
export

.PHONY: help up down reset logs psql migrate-up migrate-down migrate-version migrate-new test-db run seed generate-slots demo-reset test test-unit test-concurrency test-cover tidy fmt vet worker e2e

help: ## Tampilkan daftar perintah
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

up: ## Nyalakan Postgres
	docker compose up -d
	@echo "menunggu database siap..."
	@until docker compose exec -T postgres pg_isready -U sikons -d sikons >/dev/null 2>&1; do sleep 1; done
	@echo "siap."

down: ## Matikan container (data tetap aman di volume)
	docker compose down

reset: ## Matikan DAN hapus datanya (mulai dari nol)
	docker compose down -v

logs: ## Lihat log container
	docker compose logs -f

psql: ## Masuk ke psql
	docker compose exec postgres psql -U sikons -d sikons

# golang-migrate dijalankan sebagai service compose (lihat docker-compose.yml),
# supaya kamu tidak perlu memasang CLI tambahan DAN supaya container-nya bisa
# memanggil Postgres lewat jaringan internal compose, bukan lewat localhost,
# yang di macOS menunjuk ke VM Docker, bukan ke laptopmu.
migrate-up: ## Jalankan semua migrasi
	docker compose run --rm migrate up

migrate-down: ## Mundur satu migrasi
	docker compose run --rm migrate down 1

migrate-version: ## Lihat versi migrasi yang sedang aktif
	docker compose run --rm migrate version

migrate-new: ## Buat file migrasi baru: make migrate-new name=tambah_sesuatu
	docker compose run --rm --entrypoint migrate migrate \
		create -ext sql -dir /migrations -seq $(name)

run: ## Jalankan API server
	go run ./cmd/api

worker: ## Jalankan worker reminder email
	go run ./cmd/worker

seed: ## Isi database dengan data demo (akun admin, dosen, mahasiswa)
	go run ./cmd/seed

generate-slots: ## Generate slot untuk semua dosen aktif berdasarkan aturan ketersediaan
	go run ./cmd/generate-slots

demo-reset: ## Kosongkan database dev lalu isi data demo dan contoh konsultasi
	DEMO_MODE=true go run ./cmd/demo

# Database uji TERPISAH dari database development. Test membersihkan tabel
# dengan TRUNCATE di awal tiap test, kalau diarahkan ke database dev, data
# percobaanmu ikut hilang setiap kali test jalan.
test-db: ## Siapkan database uji (sekali saja, atau setelah `make reset`)
	-docker compose exec -T postgres psql -U sikons -d postgres -c "CREATE DATABASE sikons_test"
	docker compose run --rm --entrypoint migrate migrate \
		-path=/migrations \
		-database="postgres://sikons:sikons_dev@postgres:5432/sikons_test?sslmode=disable" up

test: ## Semua test (integrasi ikut jalan kalau TEST_DATABASE_URL diisi)
	go test ./... -race -count=1

test-unit: ## Test unit saja, cepat, tidak butuh Docker
	TEST_DATABASE_URL= go test ./... -race -count=1

test-concurrency: ## Hanya test perebutan slot, dengan output verbose
	go test ./internal/booking -race -count=1 -v -run 'Paralel|Sepuluh'

test-cover: ## Test + laporan coverage di browser
	go test ./... -race -coverpkg=./internal/... -coverprofile=coverage.out
	go tool cover -html=coverage.out -o coverage.html
	@echo "buka coverage.html"

tidy: ## Rapikan go.mod
	go mod tidy

fmt: ## Format seluruh kode
	go fmt ./...

vet: ## Analisis statis bawaan Go
	go vet ./...

# Test E2E Playwright end-to-end. Asumsi Postgres sudah nyala lewat
# `docker compose up -d`. Makefile ini tidak menyalakan container. Urutan:
# 1) migrate lalu demo-reset. ISI DATABASE DI DATABASE_URL DIHAPUS dan diganti
#    data demo, supaya test selalu mulai dari keadaan yang sama.
# 2) build binary api ke ./bin/api (bukan `go run`, start lebih cepat dan
#    tidak mengunci source tree).
# 3) `next build` di web/: next start butuh output ini.
# 4) jalankan Playwright. webServer di config (API + next start) diwarisi
#    env dari `make`, jadi DATABASE_URL, JWT_SECRET, CORS_ALLOWED_ORIGINS
#    dari .env sudah tersedia untuk kedua server.
e2e: ## Kosongkan database dev, isi data demo, lalu jalankan test E2E Playwright
	@echo "== migrate =="
	$(MAKE) migrate-up
	@echo "== demo-reset =="
	$(MAKE) demo-reset
	@echo "== build api =="
	@mkdir -p bin
	go build -o bin/api ./cmd/api
	@echo "== build web =="
	cd web && npm run build
	@echo "== jalankan playwright =="
	cd web && npx playwright test
