# Phase 4 — Security Hardening & Final Release Gate

> Nav: [Index](./README.md) · [Phase 3](./PHASE_3_RELEASE_VERIFICATION.md) · [Phase 5](./PHASE_5_FINAL_RELEASE.md) · [Security Changes](./SECURITY_CHANGES.md)

## 1. Tujuan & Ruang Lingkup

Phase 4 menindaklanjuti item blocker hasil Phase 3: penambalan dependensi aman, mitigasi enumerasi email publik, jaminan pemulihan atomik pada restore lokal, penguatan gerbang CI/CD pada seluruh workflow rilis, serta penyediaan skrip terautomasi untuk uji Supabase staging.

## 2. Masalah yang Ditemukan Sebelum Perubahan

1. **Kerentanan Dependensi (`npm audit`):** `cross-spawn@7.0.6` (Critical, dev), `websocket-driver@0.8.0` (High, runtime transitive `firebase`), `minimatch@11.0.9` (Low, dev), dan `tar@7.5.22` (High, dev `@capacitor/cli`), selain `@grpc/grpc-js <= 1.13.5` (High transitive `firebase@12` / `@firebase/firestore`).
2. **Oracle Enumerasi Email (`check-login-email`):** Ketika login gagal (`invalid_credentials`), [AuthPage.tsx](../../src/pages/AuthPage.tsx) memanggil Edge Function publik `check-login-email` (`verify_jwt = false`) untuk menampilkan `"Email ini belum terdaftar."` vs `"Password tidak sesuai."`. Endpoint publik tersebut dapat disalahgunakan untuk mengecek keberadaan akun meski ada rate-limit per isolate IP (6 req/60s).
3. **Restore Lokal Non-Atomik ([localBackup.ts](../../src/lib/localBackup.ts)):** Jika penulisan `localStorage.setItem` gagal di tengah jalan (mis. `QuotaExceededError`), sebagian kunci sudah tertimpa sementara kunci lainnya masih data lama.
4. **CI/CD Belum Memblokir Rilis dengan Penuh:**
   - [ci.yml](../../.github/workflows/ci.yml) hanya menjalankan `lint` dan `test` (belum ada `build`, `e2e`, atau `audit`).
   - [android-release.yml](../../.github/workflows/android-release.yml), [desktop-release.yml](../../.github/workflows/desktop-release.yml), [ios-build.yml](../../.github/workflows/ios-build.yml), dan [vercel-release.yml](../../.github/workflows/vercel-release.yml) belum mewajibkan job `verify` (`lint` + `test`) sebelum mempublikasikan rilis.
5. **Path Lokal di Skrip E2E:** `e2e/library-flows.spec.ts` masih mencantumkan path absolut workstation Windows dan [playwright.config.ts](../../playwright.config.ts) hanya mengarah ke `channel: 'chrome'`.

## 3. Perubahan & Perbaikan yang Dilakukan

- **Dependency Fixes (`package.json`, `package-lock.json`):**
  - Menjalankan `npm audit fix` (tanpa `--force`): mengupgrade `@capacitor-firebase/messaging` (`8.6.0 -> 8.7.0`), `cross-spawn` (`7.0.6 -> 7.1.2`), `websocket-driver` (`0.8.0 -> 0.8.3`), `minimatch` (`11.0.9 -> 11.0.18`), dan `tar` (`7.5.22 -> 7.5.24`).
  - Memverifikasi bahwa `firebase` tidak diimpor langsung untuk Firestore/gRPC di `src/` (hanya `FirebaseMessaging` native via `@capacitor-firebase/messaging`), sehingga `npm audit fix --force` (`firebase@13.5.1` breaking) sengaja **dihindari**.
- **Anti-Enumeration Default ([AuthPage.tsx](../../src/pages/AuthPage.tsx), [check-login-email/index.ts](../../supabase/functions/check-login-email/index.ts)):**
  - `AuthPage` menonaktifkan lookup `check-login-email` secara default (`import.meta.env.VITE_ENABLE_LOGIN_EMAIL_CHECK === 'true'` sebagai opt-in khusus deployment tertutup) dan memakai pesan netral `'Email atau password tidak sesuai.'` dengan link `Lupa password`.
  - Server Edge Function `check-login-email/index.ts` kini mengembalikan HTTP `200` `{ exists: null }` kecuali `Deno.env.get("ALLOW_LOGIN_EMAIL_ENUMERATION") === "true"`. *(Memerlukan `npx supabase functions deploy check-login-email` ke proyek remote agar berlaku di server live).*
  - Menambahkan unit test baru di [AuthPage.test.tsx](../../src/pages/AuthPage.test.tsx).
- **Atomic Local Restore ([localBackup.ts](../../src/lib/localBackup.ts), [localBackup.test.ts](../../src/lib/localBackup.test.ts)):**
  - `applyLocalBackupToDevice()` membaca snapshot `books`, `loans`, `settings`, dan `stockOverrides` sebelum menulis dan melakukan rollback pada blok `catch`. Diuji pada simulasi `QuotaExceededError`.
- **Hardening CI/CD & Portabilitas E2E:**
  - [ci.yml](../../.github/workflows/ci.yml): menambah job `build`, `e2e` (Chromium headless via `PLAYWRIGHT_USE_CHROMIUM='true'`), dan `audit` (`npm audit --omit=dev --audit-level=critical`).
  - [vercel-release.yml](../../.github/workflows/vercel-release.yml), [android-release.yml](../../.github/workflows/android-release.yml), [desktop-release.yml](../../.github/workflows/desktop-release.yml), [ios-build.yml](../../.github/workflows/ios-build.yml): menambah job `verify` sebagai prasyarat build/deploy.
  - [e2e/library-flows.spec.ts](../../e2e/library-flows.spec.ts) & [playwright.config.ts](../../playwright.config.ts): memakai `test-results/qa-screenshots` lintas platform secara default (`QA_SCREENSHOT_DIR` override) dan switch Chromium CI.
- **Skrip Staging RBAC & Pembaruan Runbook:**
  - Membuat [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) (exit code `2` bila kredensial staging kosong atau mendeteksi ref produksi) dan memperbarui [docs/reports/RELEASE-READINESS.md](../reports/RELEASE-READINESS.md) serta [scripts/README.md](../../scripts/README.md).

## 4. Hasil Aktual & Hal yang Tetap Terblokir

- **Terverifikasi Lokal Setelah Perubahan:** `npm run lint` (`0` error, `0` warning), `npm test` (`34` file / `201` tests passed), `npm run build` (`652ms`, 0 warning), `npm run test:e2e` (`1 passed` dalam `39.0s`), `npx --no-install cap copy` sukses, `npm audit --omit=dev --audit-level=critical` (`0` critical), `npm audit --omit=dev` (tersisa 5 high pada rantai `firebase`/`@grpc/grpc-js`), dan guard [verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) (`STAGING_EXIT=2`).
- **Terblokir Infrastruktur Eksternal:** Eksekusi staging Supabase nyata (`verify-staging-rbac.mjs` terhadap 4 akun peran), deploy ulang `check-login-email` ke remote, serta pengujian ponsel Android/iOS fisik.
- **Keputusan Akhir Phase 4:** `CONDITIONALLY READY`.
