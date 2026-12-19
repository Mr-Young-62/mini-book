# Known Issues & Risk Register — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Phase 5](./PHASE_5_FINAL_RELEASE.md) · [Decision Log](./DECISION_LOG.md)

Status masalah diklasifikasikan secara ketat berdasarkan bukti hingga penutupan Phase 5.

---

## 1. Resolved (Diperbaiki & Terverifikasi Lokal)

| ID | Deskripsi | Solusi & Bukti |
| --- | --- | --- |
| `ISS-01` | Pinjaman `overdue` bisa terpotong dari ringkasan 3 item Dashboard | Diurutkan `overdue` lebih dulu di [DashboardPage.tsx](../../src/pages/DashboardPage.tsx). |
| `ISS-02` | 3 toast berturut menutupi kontrol atas pada layar mobile `390×844` | Kapasitas toast dibatasi 2 di [ToastProvider.tsx](../../src/components/ToastProvider.tsx); E2E mobile lulus. |
| `ISS-03` | Simpan profil di Settings menghilangkan konfirmasi karena remount | [SettingsPage.tsx](../../src/pages/SettingsPage.tsx) hanya memanggil `onRefreshAppState()` saat `configChanged === true`; teruji di E2E. |
| `ISS-04` | Bundle awal >500 kB (`index` `542.27 kB`, `ScannerPage` `494.82 kB`) | Dynamic `import('@zxing/library')` + manual vendor chunking di [vite.config.ts](../../vite.config.ts); terukur di `npm run build`. |
| `ISS-05` | Inkonsistensi `README.md` vs `RoleAccessSection` di `SettingsPage.tsx` | Diselaraskan dengan migrasi `20261129000000` & `20261129000100`; `RoleAccessSection` di-gate `cloudMode && canManageRoles`. |
| `ISS-06` | 21 warning ESLint (`exhaustive-deps` & `no-useless-assignment`) | Diperbaiki bersih di 6 file (`App.tsx`, `CategorySelect.tsx`, `BarcodeScanner.tsx`, `LoansPage.tsx`, `SettingsPage.tsx`, `bookColor.ts`); `npm run lint` = `0` warning. |
| `ISS-07` | Kerentanan `cross-spawn` (Critical), `websocket-driver` (High), `minimatch` (Low) | Ditutup lewat `npm audit fix` non-breaking dan diverifikasi lewat `npm audit`. |
| `ISS-08` | Endpoint publik `check-login-email` membocorkan eksistensi email secara default | Dinonaktifkan default di [AuthPage.tsx](../../src/pages/AuthPage.tsx) & dikembalikan netral `{ exists: null }` di [check-login-email/index.ts](../../supabase/functions/check-login-email/index.ts); unit test `AuthPage.test.tsx` lulus. |
| `ISS-09` | Kegagalan tulis `localStorage` di tengah restore dapat merusak data sebagian | Ditambah rollback atomik pada `applyLocalBackupToDevice()` di [localBackup.ts](../../src/lib/localBackup.ts) + unit test. |
| `ISS-10` | Workflow rilis CI belum menjalankan gerbang `lint` & `test` sebelum publish | Ditambah job `verify` di seluruh workflow rilis + `build`, `e2e`, `audit` di [ci.yml](../../.github/workflows/ci.yml). |

---

## 2. Blocked (Membutuhkan Infrastruktur / Perangkat Eksternal)

| ID | Deskripsi | Syarat Pembuka Blokir |
| --- | --- | --- |
| `BLK-01` | Uji multi-user RBAC, RLS (`books`, `backups`, `book-covers`), signup, dan Edge Function live belum berjalan pada staging nyata | Proyek Supabase staging terpisah + menjalankan [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs). |
| `BLK-02` | Pengujian kamera barcode live, penolakan/pemulihan izin kamera, FCM Android, Web Push iOS PWA, dan safe-area/keyboard perangkat nyata | Perangkat Android & iOS fisik + APK/IPA/PWA hasil pipeline rilis. |
| `BLK-03` | Kompilasi Gradle APK dan Xcode IPA di host lokal Windows | `java` tidak ada di `PATH` lokal Windows dan Xcode butuh `macos-latest` (tersedia di GitHub Actions). |

---

## 3. Pending / Needs Verification

| ID | Deskripsi | Catatan |
| --- | --- | --- |
| `PND-01` | Deploy ulang Edge Function `check-login-email` ke Supabase remote | Kode netral anti-enumeration telah selesai di repo lokal, menunggu operator menjalankan `npx supabase functions deploy check-login-email`. |
| `PND-02` | Tombol *Pulihkan dari Cloud* di UI Settings (`loadLatestCloudBackup`) | Helper [cloudBackup.ts](../../src/lib/cloudBackup.ts) tersedia dan teruji unit test, namun UI Settings saat ini fokus ke `Simpan backup ke Supabase` & jadwal otomatis; restore cloud UI belum diwiring/diuji live. |
| `PND-03` | Tauri `cargo check` / build installer lokal | Memerlukan pengujian di workflow `desktop-release.yml` (Windows/macOS) dengan secret `TAURI_SIGNING_PRIVATE_KEY`. |
| `PND-04` | Item historis luar-kode pada audit keamanan Desember 2026 | Rotasi kunci Google Books / Gemini historis serta pengaktifan GitHub Secret Scanning & Dependabot ([SECURITY-AUDIT-2026-12-01.md](../reports/SECURITY-AUDIT-2026-12-01.md)). |

---

## 4. Accepted Risk (Risiko yang Diterima Sementara dengan Alasan Jelas)

| ID | Deskripsi | Alasan Penerimaan Sementara |
| --- | --- | --- |
| `ACC-01` | `5 high` advisories pada `@grpc/grpc-js <= 1.13.5` (via `@firebase/firestore` -> `firebase@12.19.0` <- `@capacitor-firebase/messaging@8.7.0`) | MeelieFont tidak mengimpor Firestore atau `@grpc/grpc-js`; perbaikan membutuhkan upgrade breaking `firebase@13.5.1` di luar peer `^12.6.0` `@capacitor-firebase/messaging`. Dipantau hingga plugin Capacitor mendukung Firebase v13. |
| `ACC-02` | `1 high` dev-only advisory pada `tar@7.5.24` (`tar <= 8.0.1` via `@capacitor/cli@^8.6.0`) | Hanya dipakai alat build/sync CLI saat pengembangan/CI, tidak pernah dibundle ke aplikasi klien. |
