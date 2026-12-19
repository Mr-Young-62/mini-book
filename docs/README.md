# Dokumentasi MeelieFont

Indeks terpusat untuk dokumen arsitektur, laporan audit, serta aset desain mentah di luar kode aplikasi (`src/`).

## Struktur Folder
- [`project-history/`](./project-history/README.md): Dokumentasi lengkap riwayat Phase 1–5, arsitektur, keamanan, RBAC, log keputusan, known issues, dan [DEVELOPER_HANDOVER.md](./project-history/DEVELOPER_HANDOVER.md).
- [`architecture/`](./architecture): Rancangan sistem, alur pembaruan aplikasi, dan keputusan teknis inti.
  - [READOWL-ARCHITECTURE.md](./architecture/READOWL-ARCHITECTURE.md): Arsitektur keseluruhan sistem perpustakaan, skema database, dan integrasi Supabase.
  - [READOWL-UPDATER-PLAN.md](./architecture/READOWL-UPDATER-PLAN.md): Spesifikasi sistem pembaruan aplikasi Android, Desktop (Tauri), dan Web Push.
- [`reports/`](./reports): Catatan progres implementasi, daftar periksa pra-rilis, dan laporan audit keamanan.
  - [PROGRESS.md](./reports/PROGRESS.md): Ringkasan progres implementasi dan daftar verifikasi.
  - [RELEASE-READINESS.md](./reports/RELEASE-READINESS.md): Daftar periksa rilis produksi, prosedur pemulihan cadangan, dan *rollback*.
  - [PENDING-CHECKS.md](./reports/PENDING-CHECKS.md): Daftar pemeriksaan yang tertunda sebelum rilis.
  - [PRE-PUSH-AUDIT-2026-11-27.md](./reports/PRE-PUSH-AUDIT-2026-11-27.md): Laporan audit pra-push.
  - [SECURITY-REMEDIATION.md](./reports/SECURITY-REMEDIATION.md): Catatan remediasi keamanan dan RLS.
- [napkin.md](../.claude/napkin.md): Buku catatan lintas sesi (*gotchas*, aturan keamanan, OTA Android, dan panduan testing Windows).
- [`design-sources/`](./design-sources): Aset vektor mentah hasil ekspor Figma sebelum disesuaikan menjadi komponen di `src/assets/`.
  - [`illustrations/`](./design-sources/illustrations): Ekspor ilustrasi buku dan lilin baca (`book asset.svg`, `book asset 2.svg`, `candle asset 1.svg`).
  - [`bookshelf/`](./design-sources/bookshelf): Sumber 9 tile rak kayu (`Bookshelf - Top/Middle/Bottom Left/Center/Right.svg`).
- [`assets/`](./assets): Tangkapan layar referensi (`screen.png`).

## Tautan Terkait
- [README.md](../README.md): Panduan instalasi, migrasi Supabase, dan rilis lintas platform.
- [DESIGN.md](../DESIGN.md): Panduan sistem desain visual, palet M3 Expressive Botanical, tipografi, dan gerak antarmuka.
- [scripts/README.md](../scripts/README.md): Panduan seluruh skrip utilitas CI/CD, manifest rilis, dan diagnostik layanan.
