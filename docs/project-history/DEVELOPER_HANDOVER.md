# Developer Handover Guide — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Architecture](./ARCHITECTURE_CHANGES.md) · [Database & RBAC](./DATABASE_AND_RBAC.md) · [Known Issues](./KNOWN_ISSUES.md)

Panduan ringkas namun lengkap ini dirancang agar developer baru atau AI coding agent dapat memahami proyek dan langsung produktif tanpa mengulang audit dari awal.

---

## 1. Apa itu MeelieFont Mini Library?
Aplikasi pengelola katalog dan sirkulasi perpustakaan mini berbahasa Indonesia untuk Web/PWA, Desktop (Tauri v2), Android (Capacitor), dan iOS (Capacitor / PWA) bergaya visual **Editorial Botanical Reading Room** ([DESIGN.md](../../DESIGN.md)). Mendukung **Mode Cloud (Supabase)** dengan RBAC/RLS multi-pengguna maupun **Mode Lokal (offline JSON)** di `localStorage`.

## 2. Arsitektur Aplikasi & Struktur Folder
- `src/App.tsx`: orkestrator sesi Supabase, pemeriksaan peran `current_user_role()`, gating tab berdasar `allowedTabs`, penjadwal backup cloud, dan lazy-loading 7 halaman (`DashboardPage`, `BookshelfPage`, `LoansPage`, `ScannerPage`, `ReportsPage`, `SettingsPage`, `AuthPage`).
- `src/layouts/MainLayout.tsx`: layout responsif (sidebar desktop + header & bottom navigation dock mobile).
- `src/components/`: komponen domain terpisah per folder halaman (`bookshelf/`, `dashboard/`, `loans/`, `scanner/`, `settings/`, `updater/`) serta kontrol form custom (`CategorySelect`, `DatePicker`, `RoleSelect`) — **jangan gunakan** `<select>`, `<input type="date">`, atau dialog `window.confirm` bawaan browser (`DESIGN.md` §8).
- `src/services/` & `src/lib/`: akses Supabase/localStorage, validasi ISBN (`isbnValidator.ts`), pemindai/lookup Edge Function (`metadataService.ts`), backup/restore atomik (`localBackup.ts`, `cloudBackup.ts`), updater bertanda tangan Ed25519 (`updateService.ts`).
- `supabase/`: 35 migrasi SQL (`migrations/`) + 3 Edge Functions (`book-metadata`, `check-login-email`, `send-update-push`).
- `android/`, `ios/`, `src-tauri/`: container Capacitor & Tauri.

## 3. Teknologi Utama
React `19`, TypeScript `7`, Tailwind CSS `4`, Vite `8` (Rolldown), Supabase JS v2, Capacitor `8`, Tauri v2, `@zxing/library`, Firebase Messaging plugin (Android), Web Push VAPID (`public/sw.js`), Vitest `5` + Testing Library, Playwright, dan ESLint `10`.

## 4. Setup Proyek dari Awal
```bash
npm ci --include=dev
cp .env.example .env
```
*(Untuk pengujian E2E lokal tanpa Supabase, buat `.env.e2e` dengan `VITE_SUPABASE_URL=` dan `VITE_SUPABASE_PUBLISHABLE_KEY=` kosong.)*

## 5. Konfigurasi Environment
Lihat [.env.example](../../.env.example):
- **Client build-time (non-secret):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_AUTH_REDIRECT_URL`, dan opsional rilis/push (`VITE_APP_VERSION`, `VITE_APP_VERSION_CODE`, `VITE_UPDATE_MANIFEST_URL`, `VITE_VAPID_PUBLIC_KEY`).
- **Flag opsional anti-enumeration:** Secara default login menggunakan pesan netral. Jika deployment privat benar-benar membutuhkan petunjuk email terdaftar, keduanya harus diaktifkan: `VITE_ENABLE_LOGIN_EMAIL_CHECK="true"` (client) dan `ALLOW_LOGIN_EMAIL_ENUMERATION="true"` (Edge Function secret).
- **Server-only secrets (set lewat `npx supabase secrets set`, JANGAN pakai prefix `VITE_`):** `GOOGLE_BOOKS_API_KEY`, `UPDATE_PUSH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, opsional `VAPID_SUBJECT`.

## 6. Menjalankan Development Server
```bash
npm run dev        # Vite dev server pada port 3000 (--host=0.0.0.0)
npm run preview    # Preview hasil build produksi dist/
```

## 7. Menjalankan Lint, Tests, Build, & Capacitor Sync
```bash
npm run lint       # Jalankan tsc --noEmit && eslint src
npm test           # Jalankan seluruh 34 suite Vitest & RTL (201 tests)
npm run build      # Bangun produksi dist/
npm run test:e2e   # Jalankan Playwright E2E dalam --mode e2e terisolasi
npx --no-install cap copy   # Salin dist/ ke android/ & ios/
```
Untuk memverifikasi proyek Supabase staging terpisah:
```bash
STAGING_SUPABASE_URL="https://<staging>.supabase.co" \
STAGING_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..." \
STAGING_OWNER_EMAIL="..." STAGING_OWNER_PASSWORD="..." \
STAGING_ADMIN_EMAIL="..." STAGING_ADMIN_PASSWORD="..." \
STAGING_MEMBER_A_EMAIL="..." STAGING_MEMBER_A_PASSWORD="..." \
STAGING_MEMBER_B_EMAIL="..." STAGING_MEMBER_B_PASSWORD="..." \
node scripts/verify-staging-rbac.mjs
```

## 8. Autentikasi & Role Permission
- Pendaftaran baru selalu menetapkan peran **`Member`** melalui trigger `handle_new_auth_user()`.
- Empat peran: `Owner` > `Administrator` > `Librarian` > `Member`.
- `Member` tidak melihat tab `reports` dan seluruh data katalog (`books`), `loans`, `backups`, serta storage `book-covers` terisolasi oleh `owner_id = auth.uid()`.
- Pengelolaan peran lewat UI hanya muncul saat `cloudMode && (Owner || Administrator)` (`SettingsPage.tsx`), namun penegakan izin sesungguhnya berada di Postgres RPC (`has_role('Administrator')` dan proteksi `Owner`).

## 9. Mengubah Database & Migration
1. Tambahkan file SQL baru bertimestamp urut di `supabase/migrations/` (jangan mengedit migrasi yang sudah diterapkan ke remote).
2. Sertakan `ENABLE ROW LEVEL SECURITY` serta policy eksplisit `TO authenticated`, `SET search_path` untuk fungsi `SECURITY DEFINER`, dan akhiri dengan `NOTIFY pgrst, 'reload schema';`.
3. Uji dengan `npx supabase db push` di **proyek staging terlebih dahulu**, lalu jalankan [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs).
4. Perbarui [DATABASE_AND_RBAC.md](./DATABASE_AND_RBAC.md).

## 10. Deployment
- **Web (Vercel):** Push ke `main` memicu [vercel-release.yml](../../.github/workflows/vercel-release.yml) (melewati job `verify` terlebih dulu).
- **Android / Desktop / iOS Rilis Bertag:** Push tag SemVer `vX.Y.Z` memicu [android-release.yml](../../.github/workflows/android-release.yml), [desktop-release.yml](../../.github/workflows/desktop-release.yml), dan [ios-build.yml](../../.github/workflows/ios-build.yml). Jangan pernah menurunkan `versionCode` atau mengganti Android keystore. Lihat runbook rinci di [RELEASE-READINESS.md](../reports/RELEASE-READINESS.md).
- **Edge Functions:** Deploy perubahan fungsi secara eksplisit dengan `npx supabase functions deploy <nama-fungsi>`.

## 11. Ringkasan Apa yang Sudah Selesai
- UI/UX polish, token kontras WCAG terverifikasi, `BrandMark`, dan modularisasi halaman (Phase 1–2).
- Optimasi bundle (`index` `107.61 kB`, lazy `@zxing/library`, 0 warning chunk `>500 kB`) (Phase 2).
- ESLint `0` error / `0` warning, `201` unit/RTL test lulus, E2E Mode Lokal + restore backup atomik lulus (Phase 3–4).
- `npm audit fix` non-breaking, anti-enumeration default pada `check-login-email`, dan gerbang `verify` di semua workflow CI/CD (Phase 4).
- Paket dokumentasi lengkap `docs/project-history/` (Phase 5).

## 12. Apa yang Masih Pending / Risiko Teknis
- **Wajib sebelum rilis luas:** Deploy ulang `check-login-email`, eksekusi [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) di proyek staging, dan eksekusi checklist perangkat fisik Android & iOS di [RELEASE-READINESS.md](../reports/RELEASE-READINESS.md).
- **Risiko dependensi tersisa:** `5 high` transitive pada `firebase`/`@grpc/grpc-js` (non-aktif di runtime saat ini) dan `1 high` dev-only pada `tar` (`@capacitor/cli`).
- **Fitur tambahan yang disarankan berikutnya:** Menghubungkan tombol UI *Pulihkan dari backup cloud* memakai `loadLatestCloudBackup()` di `SettingsPage.tsx`, serta rotasi/pembersihan histori API key lama dan pengaktifan Dependabot/Secret Scanning pada repositori GitHub.
