# Skrip Utilitas & Rilis MeelieFont

Seluruh skrip di folder `scripts/` dipakai oleh `package.json`, GitHub Actions (`.github/workflows/`), serta pengecekan diagnostik lokal. Jalankan semua skrip dari direktori root proyek (`c:\project\mini-book` atau `/workspace`).

## Daftar Skrip

| Skrip | Fungsi | Platform / Lingkup | Pemanggil |
|---|---|---|---|
| [`version-utils.mjs`](./version-utils.mjs) | Memvalidasi tag SemVer (`vX.Y.Z`) dan menghitung `versionCode` monoton (`MAJOR*1M + MINOR*1K + PATCH`). | Web, Android, Desktop | `npm run release:version-code`, semua workflow rilis |
| [`generate-latest-manifest.mjs`](./generate-latest-manifest.mjs) | Membuat `latest.json` untuk updater Android dari berkas APK dan mengecek kenaikan `versionCode`. | Android (Capacitor) | `npm run release:manifest`, `android-release.yml` |
| [`sign-manifest.mjs`](./sign-manifest.mjs) | Membuat pasangan kunci Ed25519 dan menandatangani JSON manifest rilis. | Android | `npm run release:sign-manifest`, `android-release.yml` |
| [`prepare-desktop-build.mjs`](./prepare-desktop-build.mjs) | Menyuntikkan versi rilis ke `src-tauri/tauri.conf.json` dan `Cargo.toml`, serta endpoint updater ke konfigurasi Tauri. | Desktop (Tauri v2) | `desktop-release.yml` |
| [`generate-desktop-manifest.mjs`](./generate-desktop-manifest.mjs) | Menyusun `desktop/latest.json` dari artefak Windows (`.exe` + `.sig`) dan macOS (`.app.tar.gz` + `.sig`). | Desktop (Tauri v2) | `desktop-release.yml` |
| [`upload-supabase-release.mjs`](./upload-supabase-release.mjs) | Mengunggah artefak dan manifest rilis ke bucket publik Supabase Storage serta memverifikasi akses publiknya. | Android & Desktop (CI) | `android-release.yml`, `desktop-release.yml` |
| [`check-desktop-manifest.mjs`](./check-desktop-manifest.mjs) | Uji asap lokal untuk memastikan `generate-desktop-manifest.mjs` membaca installer dan tanda tangan `.sig` dengan benar. | Desktop (Pengujian) | Pengujian manual / CLI |
| [`check-services.ps1`](./check-services.ps1) | Diagnostik cepat dari Windows PowerShell untuk menguji koneksi `.env` ke Supabase Auth, Postgres REST, dan Edge Function. | Lokal (Windows PowerShell) | Pengujian manual |
| [`verify-staging-rbac.mjs`](./verify-staging-rbac.mjs) | Verifikasi otomatis RLS, eskalasi peran, isolasi backup, storage `book-covers`, Edge Functions, dan refresh sesi pada proyek Supabase staging terpisah. | Staging Supabase | Pengujian pra-rilis manual |

## Contoh Penggunaan CLI

### 1. Hitung `versionCode` rilis
```bash
node scripts/version-utils.mjs v1.2.3
# atau via npm:
npm run release:version-code -- v1.2.3
```

### 2. Buat dan tandatangani manifest Android
```bash
node scripts/generate-latest-manifest.mjs \
  --tag v1.2.3 \
  --apk dist-release/MeelieFont-v1.2.3.apk \
  --bucket nama-bucket-anda \
  --out latest.json

node scripts/sign-manifest.mjs \
  --in latest.json \
  --key private.b64 \
  --out latest-signed.json
```

### 3. Persiapan build & manifest Desktop (Tauri v2)
```bash
node scripts/prepare-desktop-build.mjs \
  --tag v1.2.3 \
  --endpoint https://storage.googleapis.com/BUCKET/desktop/latest.json

node scripts/generate-desktop-manifest.mjs \
  --version 1.2.3 \
  --in build-artifacts \
  --base-url https://storage.googleapis.com/BUCKET/desktop \
  --out desktop-latest.json
```

### 4. Uji asap manifest desktop & diagnostik `.env` lokal
```bash
node scripts/check-desktop-manifest.mjs
```
```powershell
powershell -ExecutionPolicy Bypass -File scripts/check-services.ps1
```

## Referensi Arsitektur
- Rancangan updater lengkap dan struktur bucket rilis tersedia di [`../docs/architecture/READOWL-UPDATER-PLAN.md`](../docs/architecture/READOWL-UPDATER-PLAN.md).
- Konfigurasi workflow CI/CD berada di [`../.github/workflows`](../.github/workflows).
