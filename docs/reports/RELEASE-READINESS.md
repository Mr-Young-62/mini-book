# Release Readiness, Security Hardening & Rollback Runbook — MeelieFont Mini Library

> Dokumen gerbang rilis (*Release Gate*) untuk **Phase 4: Security Hardening & Final Release Gate**. Seluruh status memisahkan antara bukti yang **sudah diverifikasi langsung**, **hardening yang diterapkan di kode/CI**, dan **pengujian live/perangkat keras yang masih tertunda**.

---

## 1. Versioning & Changelog Ringkas

- **Skema versi terpusat:** Tag `vMAJOR.MINOR.PATCH` dihitung deterministik menjadi `versionCode = MAJOR * 1000000 + MINOR * 1000 + PATCH` oleh [version-utils.mjs](../../scripts/version-utils.mjs) dan disuntikkan ke bundle Web (`VITE_APP_VERSION`, `VITE_APP_VERSION_CODE`), Android ([build.gradle](../../android/app/build.gradle)), iOS ([prepare-ios-build.mjs](../../scripts/prepare-ios-build.mjs)), serta Desktop Tauri ([prepare-desktop-build.mjs](../../scripts/prepare-desktop-build.mjs)).
- **Baseline lokal:** `package.json` (`0.0.0`), `android/app/build.gradle` fallback (`1.0.0` / `versionCode 1`), `src-tauri/tauri.conf.json` (`1.0.0`), `ios/App/App/Info.plist` (`$(MARKETING_VERSION)` / `$(CURRENT_PROJECT_VERSION)`). Rilis produksi harus dibuat dari tag SemVer (`v*`).
- **Ringkasan stabilisasi & hardening (Phase 1–4):**
  - **UX & Performa:** pemisahan modul seluruh halaman utama, prioritas pinjaman `overdue`, pembatasan stack toast (maks. 2), fix remount saat simpan profil Settings, lazy-load `@zxing/library`, serta code-splitting Vite/Rolldown (`index` ~107 kB, `ScannerPage` ~44 kB, 0 warning chunk).
  - **ESLint & Testing:** `npm run lint` bersih (`0` error, `0` warning tanpa *rule disable*), unit & RTL test (`npm test`), Playwright E2E multi-viewport (`390×844`, `768×1024`, `1440×900`) termasuk error recovery JSON backup rusak/skema lama.
  - **Phase 4 Hardening:** `npm audit fix` non-breaking (menutup 1 critical + 1 low + 2 high termasuk runtime `websocket-driver`), anti-enumeration default pada [AuthPage.tsx](../../src/pages/AuthPage.tsx) & [check-login-email](../../supabase/functions/check-login-email/index.ts), rollback atomik pada `applyLocalBackupToDevice` ([localBackup.ts](../../src/lib/localBackup.ts)), gerbang `verify` di seluruh workflow CI/rilis, serta skrip staging [verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs).

---

## 2. Dependency Vulnerability Status

- **Sudah Diselesaikan (non-breaking `npm audit fix`):**
  - `cross-spawn` `7.0.6 -> 7.1.2` (**Critical** — command injection Windows pada `eslint` & `@capacitor/cli`).
  - `minimatch` `11.0.9 -> 11.0.18` (**Low** — cache key matching).
  - `websocket-driver` `0.8.0 -> 0.8.3` (**High** pada rantai runtime `firebase` -> `@firebase/database` -> `faye-websocket`).
  - `tar` dinaikkan `7.5.22 -> 7.5.24` dan `@capacitor-firebase/messaging` `8.6.0 -> 8.7.0`.
- **Kerentanan Tersisa & Paparan Aktual:**
  - `npm audit --omit=dev`: tersisa `5 high` pada rantai `@grpc/grpc-js <= 1.13.5` -> `@firebase/firestore` -> `@firebase/firestore-compat` -> `firebase@12.19.0` (peer `@capacitor-firebase/messaging@8.7.0`). Perbaikan otomatis membutuhkan `firebase@13.5.1` (breaking major). MeelieFont **tidak** mengimpor `@firebase/firestore` ataupun `@grpc/grpc-js` (kode hanya memakai `FirebaseMessaging` native Capacitor), sehingga paparan runtime di bundle klien tidak aktif.
  - `npm audit` (termasuk devDependencies): tersisa `tar@7.5.24` (`high` di `tar <= 8.0.1` via `@capacitor/cli@^8.6.0`, dev/build CLI saja, tidak masuk ke bundle produksi).

---

## 3. Keamanan Email Enumeration & Konfigurasi Auth

- **Perubahan Default (`fail-closed` anti-enumeration):**
  - Sebelumnya, `AuthPage` memanggil `POST /functions/v1/check-login-email` setelah `signInWithPassword` gagal (`invalid_credentials`) untuk membedakan `'Email ini belum terdaftar.'` vs `'Password tidak sesuai.'`.
  - **Hardening Phase 4:** [AuthPage.tsx](../../src/pages/AuthPage.tsx) tidak lagi memanggil `check-login-email` secara default, dan langsung memakai pesan anti-enumeration `'Email atau password tidak sesuai.'` beserta tautan `Lupa password` (`buildCredentialFeedback(null)`). Pada sisi server, [check-login-email/index.ts](../../supabase/functions/check-login-email/index.ts) kini juga mengembalikan respons netral `{ exists: null }` kecuali variabel server `ALLOW_LOGIN_EMAIL_ENUMERATION="true"` dan variabel build `VITE_ENABLE_LOGIN_EMAIL_CHECK="true"` sengaja diaktifkan pada deployment tertutup.
  - **Trade-off UX vs Keamanan:** Pengguna yang salah ketik alamat email tidak lagi diberi tahu apakah email terdaftar saat gagal masuk (tautan daftar tetap tersedia di tombol bawah form), namun permukaan *unauthenticated email harvesting* melalui endpoint publik tertutup secara default.

---

## 4. CI/CD Pipeline Verification Status

- **[ci.yml](../../.github/workflows/ci.yml):** Menjalankan `lint` (`tsc --noEmit` + `eslint src`), `test` (`vitest run`), `build` (`vite build`), `e2e` (`playwright test` dengan Chromium headless `--mode e2e` terisolasi), serta `audit` (`npm audit --omit=dev --audit-level=critical` sebagai gerbang wajib + ringkasan audit penuh tanpa membocorkan secret).
- **Release Gate ([android-release.yml](../../.github/workflows/android-release.yml), [desktop-release.yml](../../.github/workflows/desktop-release.yml), [ios-build.yml](../../.github/workflows/ios-build.yml), [vercel-release.yml](../../.github/workflows/vercel-release.yml)):** Seluruh workflow rilis kini memiliki job `verify` (`npm ci --include=dev`, `npm run lint`, `npm test`, serta `npm audit --omit=dev --audit-level=critical` pada build native/desktop) sebagai syarat sebelum build & publikasi artefak/deploy produksi.

---

## 5. Supabase Staging Security Test (Status: BLOCKED pada Lingkungan Ini)

- **Alasan Terblokir:** Tidak tersedia proyek/kredensial Supabase staging terpisah pada sesi lokal ini. Sesuai kebijakan keamanan, proyek produksi (`jrlpwmsgptayfymguhnl`) **tidak** dipakai untuk uji destruktif/multi-akun.
- **Cara Menjalankan pada Proyek Staging Terpisah:**
  1. Siapkan 1 proyek Supabase baru khusus staging dengan 35 migrasi (`supabase/migrations/`) dan 3 Edge Function (`book-metadata`, `check-login-email`, `send-update-push`) ter-deploy.
  2. Buat 4 akun uji (`Owner`, `Administrator`, `Member A`, `Member B`) dan tetapkan peran masing-masing lewat SQL Editor staging.
  3. Jalankan skrip terautomasi [verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) (skrip memblokir eksekusi otomatis bila URL mengarah ke ref produksi):
     ```bash
     STAGING_SUPABASE_URL="https://<staging-ref>.supabase.co" \
     STAGING_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..." \
     STAGING_OWNER_EMAIL="..." STAGING_OWNER_PASSWORD="..." \
     STAGING_ADMIN_EMAIL="..." STAGING_ADMIN_PASSWORD="..." \
     STAGING_MEMBER_A_EMAIL="..." STAGING_MEMBER_A_PASSWORD="..." \
     STAGING_MEMBER_B_EMAIL="..." STAGING_MEMBER_B_PASSWORD="..." \
     node scripts/verify-staging-rbac.mjs
     ```
  4. Catat hasil PASS/FAIL tiap cek (isolasi `books`/`backups`/`book-covers`, penolakan eskalasi `Member`, perlindungan `Owner`, otorisasi Edge Function, JWT refresh, dan logout).

---

## 6. Mobile Release Verification Plan (Status: Belum Teruji pada Perangkat Fisik)

- **Host Build Note:** Pada lingkungan Windows saat ini, `npx --no-install cap copy` berjalan sukses menyinkronkan `dist/`, namun kompilasi APK/AAB memerlukan JDK (`java` tidak ada di `PATH` lokal; tersedia di Ubuntu CI) dan IPA iOS memerlukan macOS + Xcode (`macos-latest` di `ios-build.yml`).

### Android Physical Device Checklist (Signed APK/AAB)
1. Unduh APK bertanda tangan resmi dari tag GitHub Release (`MeelieFont-v*.apk`, package `org.readowl.library`, jangan pakai `app-debug.apk`).
2. **Izin & Pemindai Kamera:** Buka tab *Pindai ISBN*, tolak izin kamera lalu konfirmasi pesan error spesifik tampil; aktifkan izin via *Pengaturan Android / dialog ulang* dan pindai minimal 2 buku ber-ISBN-13 nyata + 1 barcode non-ISBN.
3. **FCM Notification:** Pastikan notifikasi diaktifkan di *Pengaturan → Aplikasi & notifikasi*; kirim sinyal rilis atau picu pengecekan pembaruan manual dan konfirmasi banner rilis tampil dengan verifikasi signature Ed25519.
4. **Safe Area, Dialog, & Keyboard:** Putar orientasi / buka keyboard pada form tambah buku, modal pinjaman, dan filter kategori (`390dp` & tablet Android) serta pastikan dock bawah tidak menumpuk di atas input.

### iOS Physical Device Checklist (Safari / Home Screen PWA & IPA)
1. **Home Screen Install (iOS 16.4+):** Buka URL produksi di Safari → *Share → Add to Home Screen*; buka aplikasi dari ikon Home Screen dalam mode standalone.
2. **Kamera & Scan Foto:** Uji izin kamera Safari dan jalur fallback *Pindai dari foto* pada `ScannerPage`, serta input ISBN manual.
3. **Web Push (VAPID):** Buka *Pengaturan → Aplikasi & notifikasi → Notifikasi pembaruan (Web / iOS)*, aktifkan langganan, dan konfirmasi tersimpan di `push_subscriptions` untuk platform `ios-pwa`.
4. **Safe Area & Keyboard:** Pastikan header, tombol modal simpan, dan dock navigasi bawah mematuhi `env(safe-area-inset-*)` saat keyboard numerik/teks iOS terbuka.

---

## 7. Backup & Restore Verification Status

- **Terverifikasi Otomatis:**
  - Ekspor payload JSON membersihkan `owner_id`, kunci Supabase, dan token sesi (`localBackup.test.ts`).
  - Penolakan JSON rusak, file kosong, file `> 10 MB`, dan `schemaVersion != 1` terbukti gagal aman tanpa mengubah data perangkat yang ada (`localBackup.test.ts` + `e2e/library-flows.spec.ts`).
  - **Proteksi kegagalan di tengah penulisan:** `applyLocalBackupToDevice()` kini membuat snapshot dan melakukan **rollback atomik** ke nilai sebelumnya apabila `localStorage.setItem` gagal (mis. `QuotaExceededError`), teruji di unit test `localBackup.test.ts`.
  - Kepemilikan backup Cloud (`backups`) dan validasi `loadLatestCloudBackup()` / `deleteCloudBackup()` diuji lewat mock Supabase client (`cloudBackup.test.ts`).
- **Belum Diverifikasi Live:** Restore `backups` langsung dari proyek Supabase staging nyata.

---

## 8. Production Deployment & Rollback Procedure

### Pra-Rilis Wajib
1. Luluskan seluruh gerbang `ci.yml` (`lint`, `test`, `build`, `e2e`, `audit`).
2. Jalankan [verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) terhadap proyek Supabase staging terpisah + verifikasi manual fisik Android & iOS di atas.
3. Pastikan seluruh 35 migrasi Supabase ter-push, secret server (`GOOGLE_BOOKS_API_KEY`, `UPDATE_PUSH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) terpasang, dan **Confirm email** aktif di Auth Dashboard produksi.

### Prosedur Rollback
| Komponen | Langkah Rollback | Peringatan Kritis |
| --- | --- | --- |
| **Web (Vercel)** | Gunakan *Instant Rollback* di Vercel Dashboard ke deployment stabil sebelumnya, atau `git revert` ke `main`. | Pastikan versi rollback masih cocok dengan skema Postgres & RPC aktif. |
| **Android / Desktop OTA** | **Jangan hapus tag atau menurunkan `versionCode`.** Buat tag patch baru lebih tinggi (`v1.0.12 > v1.0.11`) dari commit hasil revert agar `versionCode` tetap naik secara monoton dan diterima updater. | Keystore Android harus tetap sama agar pembaruan in-place tidak ditolak Package Installer. |
| **Supabase Database** | **Jangan hapus tabel/data produksi.** Terapkan migrasi forward-fix baru atau pulihkan snapshot Point-in-Time Supabase. | Pertahankan seluruh kebijakan RLS tetap aktif. |
| **Edge Functions** | Checkout commit stabil fungsi (`supabase/functions/<nama>`) lalu jalankan `npx supabase functions deploy <nama>`. | Pastikan `ALLOW_LOGIN_EMAIL_ENUMERATION` tidak diaktifkan di produksi publik. |
