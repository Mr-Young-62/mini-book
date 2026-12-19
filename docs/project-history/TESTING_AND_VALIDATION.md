# Testing & Validation — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Phase 5](./PHASE_5_FINAL_RELEASE.md) · [Known Issues](./KNOWN_ISSUES.md)

## 1. Perintah Verifikasi Resmi (`package.json`)

| Perintah | Target / Tool | Lingkup | Status Lokal Terakhir |
| --- | --- | --- | --- |
| `npm run lint` | `tsc --noEmit && eslint src` | TypeScript strict check + ESLint (`@babel/eslint-parser` & `react-hooks`) | **Lulus (`0` error, `0` warning)** |
| `npm test` | `vitest run` (`vitest.config.ts`) | Unit tests & React Testing Library (`jsdom`) | **Lulus (`34` file, `201` tests passed)** |
| `npm run build` | `vite build` (`vite.config.ts`) | Bundle produksi web + verifikasi chunk | **Lulus (`~0.65s`, 0 warning chunk `>500 kB`)** |
| `npm run test:e2e` | `playwright test` (`playwright.config.ts`) | Uji end-to-end browser & visual QA (`--mode e2e` Mode Lokal terisolasi) | **Lulus (`1 passed` dalam ~39s)** |
| `npx --no-install cap copy` | Capacitor CLI | Salin `dist/` ke `android/` dan `ios/` | **Lulus (`exit 0`)** |
| `npm audit --omit=dev --audit-level=critical` | npm CLI | Gerbang zero critical CVE runtime | **Lulus (`exit 0`; tersisa 5 high transitive `firebase`)** |
| `node scripts/verify-staging-rbac.mjs` | Node script | Uji live RLS, RBAC, backup & Edge Function staging | **Blocked (`exit 2`, belum ada kredensial staging)** |

## 2. Cakupan Suite Test (`npm test`)

- **34 file test, 201 kasus uji** terbagi ke:
  - **UI & Workflow Components (React Testing Library):** `AuthPage.test.tsx` (termasuk uji default anti-enumeration), `MainLayout.test.tsx`, `BookshelfPage.test.tsx` (perpindahan view, detail, edit, arsip/restore), `LoansPage.test.tsx` (buat pinjaman, kembali, buka ulang, hapus dengan konfirmasi), `AccountBackupSection.test.tsx`.
  - **Services & Updater:** `updateService.test.ts`, `isbnValidator.test.ts`, `metadataService.test.ts`, `codeResolver.test.ts`, `pushService.test.ts`.
  - **Domain & Security Helpers (`src/lib/`):** `localBackup.test.ts` (termasuk uji rollback atomik `QuotaExceededError`), `cloudBackup.test.ts` (save, auth guard, load/corrupt rejection, delete), `authErrors.test.ts`, `authRedirect.test.ts`, `supabaseConfig.test.ts`, `userRole.test.ts`, `loans.test.ts`, `stock.test.ts`, `csv.test.ts`, `covers.test.ts`, `bookColor.test.ts`, `categoryOptions.test.ts`, `datePicker.test.ts`, `datetime.test.ts`, `activityLog.test.ts`, `books.test.ts`, `dbErrors.test.ts`, `errorMessage.test.ts`, `id.test.ts`, `cloudBackupScheduler.test.ts`.
  - **Edge Function Pure Logic (`supabase/functions/`):** `isbnSearch.test.ts`, `rateLimit.test.ts`, `emailCheck.test.ts`, `endpointGuard.test.ts`.

## 3. Cakupan Playwright E2E (`e2e/library-flows.spec.ts`)

Berjalan terisolasi dengan `--mode e2e` (`VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY` kosong agar data produksi tidak tersentuh):
1. Menambah 3 buku melalui modal katalog + verifikasi stok & kategori.
2. Membuka tab `Pindai ISBN` & verifikasi UI fallback ketika kamera tidak tersedia di headless Chromium.
3. Membuat pinjaman baru, menandai dikembalikan, membuka kembali, dan menyapu notifikasi toast.
4. Memeriksa `0` horizontal overflow (`scrollWidth <= innerWidth`) di **7 halaman** + 3 view Rak Buku pada viewport **`390×844`**, **`768×1024`**, dan **`1440×900`** serta merekam screenshot ke `test-results/qa-screenshots` (override opsional via `QA_SCREENSHOT_DIR`).
5. Menguji ekspor CSV Laporan (`*.csv`), menyimpan profil perpustakaan, mengunduh cadangan JSON (`meeliefont-backup-*.json`), menolak `malformed.json` dan `schemaVersion: 99`, menghapus data lokal (`0 buku`, `0 pinjaman`), lalu memulihkan berkas unduhan asli kembali ke `3 buku`, `1 pinjaman`, dan memverifikasi `0` error konsol/halaman.

## 4. Perbedaan Kejujuran Status Pengujian

- **Tested Locally (Automated):** Seluruh unit/RTL test, ESLint/TSC, produksi Vite build, `cap copy`, dan alur Mode Lokal + backup recovery di Chromium headless.
- **Tested on Staging:** *Not tested in Phase 2–5* (dibatasi oleh ketiadaan proyek Supabase staging terpisah; skrip siap di `scripts/verify-staging-rbac.mjs`).
- **Tested on Physical Devices:** *Not tested* pada host Windows ini (tidak ada ponsel Android/iOS terhubung, tidak ada `java` di `PATH` lokal, Xcode butuh `macos-latest`).
