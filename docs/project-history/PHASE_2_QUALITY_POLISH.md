# Phase 2 — Visual QA, UX Polish, Performance Optimization & RBAC Audit

> Nav: [Index](./README.md) · [Phase 1](./PHASE_1_UI_UX_AUDIT.md) · [Phase 3](./PHASE_3_RELEASE_VERIFICATION.md)

## 1. Tujuan & Ruang Lingkup

Phase 2 berfokus pada pengujian visual lintas viewport (`390×844`, `768×1024`, `1440×900`), perbaikan defek UX nyata, optimasi ukuran bundle (`>500 kB`), penyelesaian inkonsistensi dokumentasi vs backend RBAC, serta penambahan tooling uji otomatis (ESLint, React Testing Library, dan Playwright).

## 2. Temuan & Masalah Sebelum Perubahan

1. **Prioritas Pinjaman Terlambat Terpotong di Dashboard:** Ketika terdapat lebih dari 3 pinjaman aktif, slice 3 item pada Dashboard tidak menjamin pinjaman berstatus `overdue` muncul lebih dulu.
2. **Tumpukan Toast Menutupi Kontrol Header di Mobile (`390×844`):** `ToastProvider` mengizinkan hingga 3 toast berturut-turut, yang pada skenario aksi cepat (pinjam/kembali/arsip) menutupi tombol navigasi/aksi di bagian atas layar.
3. **Bug Remount Saat Simpan Profil di `SettingsPage.tsx`:** Menekan `Simpan pengaturan` selalu memanggil `onRefreshAppState()`, yang menaikkan `appRefreshKey` di `App.tsx`, memaksa `<MainLayout key={appRefreshKey}>` me-remount `SettingsPage` dan menghilangkan banner `'Pengaturan berhasil disimpan.'` seketika.
4. **Copy & Akses Bagian Settings di Mode Lokal:** Save Bar masih menyebut penyimpanan koneksi database dan `AccountBackupSection` menyebut `#koneksi` meski `HIDE_DATABASE_CONNECTION_UI` bernilai `true`; selain itu `RoleAccessSection` perlu dipastikan hanya tampil di Mode Cloud.
5. **Pesan Kamera Kurang Spesifik:** Kegagalan kamera di `BarcodeScanner.tsx` belum membedakan `NotAllowedError`, `NotFoundError`, dan `NotReadableError`.
6. **Pembengkakan Bundle Awal:** `index-*.js` (`542.27 kB`) dan `ScannerPage-*.js` (`494.82 kB`) melebihi ambang 500 kB karena impor statis `@zxing/library` dan belum adanya grouping vendor di `vite.config.ts`.
7. **Inkonsistensi `README.md` vs `SettingsPage.tsx`:** `README.md` lama menyatakan RPC manajemen peran dikunci ke `service_role` hanya dari migrasi menengah, padahal migrasi `20261129000000_least_privilege_signup.sql` dan `20261129000100_lock_library_role_rpcs_authenticated.sql` secara sengaja membuka `EXECUTE` ke `authenticated` untuk mendukung `RoleAccessSection` dengan penjagaan server-side.

## 3. Perubahan yang Dilakukan

- **UX & Visual Fixes:**
  - [DashboardPage.tsx](../../src/pages/DashboardPage.tsx): mengurutkan `activeLoans` agar status `overdue` tampil pertama (berdasarkan `due_date` terawal).
  - [ToastProvider.tsx](../../src/components/ToastProvider.tsx): menurunkan batas toast simultan dari `3` menjadi `2`.
  - [SettingsPage.tsx](../../src/pages/SettingsPage.tsx): memanggil `onRefreshAppState()` hanya bila `configChanged === true`, memicu toast sukses pada penyimpanan, menyesuaikan copy Save Bar terhadap `HIDE_DATABASE_CONNECTION_UI`, dan menggating `RoleAccessSection` dengan `showRoleManagement = cloudMode && canManageRoles`.
  - [AccountBackupSection.tsx](../../src/components/settings/AccountBackupSection.tsx): menyembunyikan teks petunjuk `#koneksi` ketika `showConnectionShortcut` false.
  - [BarcodeScanner.tsx](../../src/components/scanner/BarcodeScanner.tsx): menambahkan helper `getCameraErrorMessage` untuk error izin, perangkat tidak ditemukan, dan kamera sedang dipakai.
- **Performance Optimization:**
  - [BarcodeScanner.tsx](../../src/components/scanner/BarcodeScanner.tsx): mengganti impor statis `@zxing/library` menjadi dynamic `await import('@zxing/library')` pada jalur fallback non-`BarcodeDetector`.
  - [vite.config.ts](../../vite.config.ts): menambahkan `build.rolldownOptions.output.codeSplitting.groups` (`vendor-react`, `vendor-supabase`, `vendor-native`, `vendor-zxing`).
- **RBAC & Documentation Sync:**
  - Memperbarui [README.md](../../README.md) agar selaras dengan perilaku migrasi terbaru dan menambahkan smoke test RBAC langkah 5.
- **Tooling & Testing Setup:**
  - Menambahkan [eslint.config.js](../../eslint.config.js), [vitest.config.ts](../../vitest.config.ts), [playwright.config.ts](../../playwright.config.ts), [e2e/library-flows.spec.ts](../../e2e/library-flows.spec.ts), dan `.env.e2e` (gitignored, Mode Lokal terisolasi), serta 5 suite React Testing Library (`AuthPage.test.tsx`, `MainLayout.test.tsx`, `BookshelfPage.test.tsx`, `LoansPage.test.tsx`, `AccountBackupSection.test.tsx`).

## 4. Hasil Aktual & Hal yang Belum Terselesaikan di Phase 2

- **Ukuran Bundle:** `index-*.js` turun dari `542.27 kB` menjadi `107.22 kB` (`31.03 kB` gzip); `ScannerPage-*.js` turun dari `494.82 kB` menjadi `44.09 kB` (`11.83 kB` gzip), dengan lazy `vendor-zxing` `454.03 kB`. Peringatan chunk `>500 kB` hilang.
- **Automated Checks (Mode Lokal):** `npm run lint` (`0` error, `21` warning non-fatal tersisa), `npm test` (`34` file / `197` tests passed), `npm run test:e2e` (`1 passed`), dan `npx --no-install cap copy` sukses.
- **Tertunda ke Phase 3:**
  - Menyelesaikan 21 warning ESLint (`react-hooks/exhaustive-deps` & `no-useless-assignment`).
  - Uji live Supabase Auth/RLS dan perangkat fisik (tidak tersedia kredensial staging & ponsel uji pada host Windows).
