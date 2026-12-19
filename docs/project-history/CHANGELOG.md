# Changelog — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Decision Log](./DECISION_LOG.md) · [Known Issues](./KNOWN_ISSUES.md)

Catatan perubahan yang terverifikasi pada repository. Karena `git.exe` tidak tersedia pada lingkungan kerja Windows saat penyusunan dokumen akhir, sebagian hash commit historis dicatat sebagai `Historical information unavailable` kecuali yang memang tercatat dalam laporan audit atau log tag resmi (`ba4ab9f` pada `PROGRESS.md`, `f4bd8ab` pada rilis `v1.0.11`).

---

## [Phase 5 — Documentation & Final Release Verification] (2026-12-19)
### Added
- Paket dokumentasi proyek lengkap di `docs/project-history/` (overview, laporan Phase 1–5, arsitektur, keamanan, database & RBAC, testing & validasi, developer handover, decision log, known issues, dan changelog).
- Tautan dokumentasi riwayat & handover pada [README.md](../../README.md) dan [docs/README.md](../README.md).

### Verified (Lokal)
- Seluruh gerbang lokal (`npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`, `npx --no-install cap copy`, `npm audit --omit=dev --audit-level=critical`, serta konsistensi tautan dokumen) dijalankan ulang dan lulus.

---

## [Phase 4 — Security Hardening & Release Gate] (2026-12-19)
### Changed & Hardened
- **Dependencies:** Menjalankan `npm audit fix` non-breaking (`@capacitor-firebase/messaging` `8.6.0 -> 8.7.0`, `cross-spawn` `7.0.6 -> 7.1.2`, `tar` `7.5.22 -> 7.5.24`, `websocket-driver` `0.8.0 -> 0.8.3`, `minimatch` `11.0.9 -> 11.0.18`); menutup kerentanan critical dan low serta runtime `websocket-driver` high.
- **Anti-Enumeration Auth ([AuthPage.tsx](../../src/pages/AuthPage.tsx), [check-login-email/index.ts](../../supabase/functions/check-login-email/index.ts)):** Menonaktifkan pembedaan `"Email ini belum terdaftar."` vs `"Password tidak sesuai."` secara default; fungsi server kini mengembalikan `{ exists: null }` kecuali opt-in eksplisit `ALLOW_LOGIN_EMAIL_ENUMERATION="true"` dan `VITE_ENABLE_LOGIN_EMAIL_CHECK="true"`.
- **Atomic Local Restore ([localBackup.ts](../../src/lib/localBackup.ts)):** `applyLocalBackupToDevice()` kini membuat snapshot dan melakukan rollback seluruh kunci `readowl_data_*` apabila terjadi kegagalan tulis di tengah operasi (`QuotaExceededError`).
- **CI/CD Release Gates (`.github/workflows/`):** Menambahkan job `build`, `e2e`, dan `audit` (`--audit-level=critical`) ke [ci.yml](../../.github/workflows/ci.yml), serta job `verify` wajib di [android-release.yml](../../.github/workflows/android-release.yml), [desktop-release.yml](../../.github/workflows/desktop-release.yml), [ios-build.yml](../../.github/workflows/ios-build.yml), dan [vercel-release.yml](../../.github/workflows/vercel-release.yml).
- **Portabilitas E2E ([e2e/library-flows.spec.ts](../../e2e/library-flows.spec.ts), [playwright.config.ts](../../playwright.config.ts)):** Menghapus path absolut lokal pada folder screenshot E2E dan mendukung switch `PLAYWRIGHT_USE_CHROMIUM=true` untuk CI Linux.

### Added
- Skrip terautomasi [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) dengan proteksi anti-eksekusi produksi.
- Unit test baru di [AuthPage.test.tsx](../../src/pages/AuthPage.test.tsx) dan [localBackup.test.ts](../../src/lib/localBackup.test.ts).

---

## [Phase 3 — Production Verification & ESLint Hygiene] (2026-12-19)
### Changed
- Menyelesaikan **21 warning ESLint** (`react-hooks/exhaustive-deps` pada `App.tsx`, `CategorySelect.tsx`, `BarcodeScanner.tsx`, `LoansPage.tsx`, `SettingsPage.tsx`, dan 13 `no-useless-assignment` pada `bookColor.ts`) tanpa menonaktifkan aturan ESLint (`0` error, `0` warning).
- Memperluas uji cadangan & pemulihan pada [cloudBackup.test.ts](../../src/lib/cloudBackup.test.ts) dan [e2e/library-flows.spec.ts](../../e2e/library-flows.spec.ts) (penolakan JSON rusak & skema `99`, wipe data lokal, dan restore round-trip).
- Menambahkan [docs/reports/RELEASE-READINESS.md](../reports/RELEASE-READINESS.md).

---

## [Phase 2 — Visual QA, Polish, Performance & RBAC Audit] (2026-12-18 / 2026-12-19)
### Fixed
- Mengurutkan pinjaman `overdue` di urutan teratas pada ringkasan aktif [DashboardPage.tsx](../../src/pages/DashboardPage.tsx).
- Membatasi toast simultan di [ToastProvider.tsx](../../src/components/ToastProvider.tsx) dari 3 menjadi 2 agar tidak menutupi tombol atas pada layar mobile `390×844`.
- Memperbaiki bug remount `SettingsPage` saat menyimpan profil perpustakaan dengan memanggil `onRefreshAppState()` hanya ketika `configChanged === true` dan memperbarui teks Save Bar saat `HIDE_DATABASE_CONNECTION_UI` aktif.
- Menyembunyikan rujukan `#koneksi` pada `AccountBackupSection` ketika Shortcut koneksi disembunyikan, dan membatasi tampilan `RoleAccessSection` hanya untuk Mode Cloud (`cloudMode && canManageRoles`).
- Menambahkan pesan error kamera yang lebih spesifik (`getCameraErrorMessage` di `BarcodeScanner.tsx`).

### Optimized
- Mengonversi `@zxing/library` menjadi dynamic import dan menambahkan `codeSplitting.groups` pada [vite.config.ts](../../vite.config.ts); menurunkan entry `index-*.js` dari `542.27 kB` menjadi `~107 kB` dan `ScannerPage-*.js` dari `494.82 kB` menjadi `44.09 kB` (0 chunk warnings `>500 kB`).

### Added & Synced
- Menyelaraskan [README.md](../../README.md) bagian Auth/RBAC dengan migrasi `20261129000000_least_privilege_signup.sql` dan `20261129000100_lock_library_role_rpcs_authenticated.sql`.
- Menambahkan [eslint.config.js](../../eslint.config.js), [vitest.config.ts](../../vitest.config.ts), [playwright.config.ts](../../playwright.config.ts), [e2e/library-flows.spec.ts](../../e2e/library-flows.spec.ts), dan 5 suite test React Testing Library.

---

## [Phase 1 & Baseline Pra-Phase 2] (November–Desember 2026)
- **Rilis `v1.0.11` (commit `f4bd8ab` pada GitHub Releases):** Rilis multi-platform APK/OTA Android, installer Windows/macOS, dan manifest terverifikasi Ed25519; icon aplikasi & animasi progres update bergaya Play Store (`PlayStoreUpdateProgress.tsx`), perbaikan konektivitas/auth Android, dan penyelarasan notifikasi web push / VAPID.
- **Audit UI/UX & Modularisasi (Phase 1):** Pembuatan `BrandMark.tsx`, pemangkasan wordmark `meeliefont-logo.png`, standarisasi token M3 Botanical di [DESIGN.md](../../DESIGN.md) & `src/index.css`, serta pemecahan halaman utama ke subkomponen di `src/components/{bookshelf,dashboard,loans,scanner,settings}/`.
- **Migrasi Skema & Keamanan Supabase (`20261102000000` s/d `20261203000000`):** Penerapan 35 migrasi mencakup katalog privat per `owner_id`, sirkulasi pinjaman & stok atomik (`create_loan_atomic`), least-privilege signup `Member`, penguncian RPC peran, pencabutan privilege tabel berlebih, `check_email_registered`, `book-covers` storage RLS, serta `backups` cloud RLS. *(Commit detail per migrasi sebelum audit: `Historical information unavailable` di luar `ba4ab9f` yang tercatat di `PROGRESS.md`).*
