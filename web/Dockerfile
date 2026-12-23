# Image frontend SIKONS (Next.js, output standalone). Konteks build adalah
# folder web/:
#
#   docker build -t sikons-web web/
#
# NEXT_PUBLIC_API_URL DITANAM saat build (Next mengganti
# process.env.NEXT_PUBLIC_* dengan nilainya di bundle browser), jadi
# mengubahnya berarti build ulang image. Bawaannya "/api/v1": path relatif,
# supaya browser memanggil api di origin yang sama lewat Caddy dan cookie
# refresh (Path /api/v1/auth) ikut terkirim.

# ---------------------------------------------------------------- deps
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# npm ci memasang PERSIS isi package-lock.json, termasuk devDependencies
# yang dibutuhkan saat build (TypeScript, Tailwind). Image akhir tidak
# membawa folder ini.
RUN npm ci --no-audit --no-fund

# ---------------------------------------------------------------- build
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_API_URL=/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Alamat situs untuk gambar pratinjau tautan.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------------------------------------------------------------- runtime
# Output standalone hanya berisi server.js dan modul yang benar-benar
# dipakai saat runtime (dilacak Next ketika build), jadi node_modules
# lengkap tidak perlu ikut. Folder static tidak termasuk di dalamnya, jadi
# disalin terpisah. Kalau nanti ada folder public, itu juga perlu disalin.
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
# Docker mengisi HOSTNAME dengan id container. server.js memakai HOSTNAME
# sebagai alamat listen, jadi ditimpa supaya mendengarkan di semua antarmuka
# dan bisa dihubungi Caddy lewat jaringan compose.
ENV HOSTNAME=0.0.0.0

# User `node` (uid 1000) sudah tersedia di image resmi node, jadi tidak
# perlu membuat user baru. File dimiliki user itu supaya Next bisa menulis
# cache di .next/cache.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000
CMD ["node", "server.js"]
