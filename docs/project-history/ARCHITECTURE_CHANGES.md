# Architecture Changes — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Database & RBAC](./DATABASE_AND_RBAC.md) · [Security Changes](./SECURITY_CHANGES.md)

## 1. Struktur Modul Frontend Terkini (`src/`)

Arsitektur frontend memakai React 19 + TypeScript tanpa library manajemen state eksternal (state lokal React + static services di `src/services/` + helper murni di `src/lib/`):

```text
src/
├── App.tsx                  # Entry aplikasi: ToastProvider, session/role Cloud vs Mode Lokal, tab RBAC, updater
├── layouts/
│   └── MainLayout.tsx       # Chrome responsif (sidebar desktop + header & bottom dock mobile)
├── pages/                   # Komponen halaman lazy-loaded via React.lazy() di App.tsx
│   ├── AuthPage.tsx         # Sign-in/Register Email + Google OAuth + reset password + access request
│   ├── DashboardPage.tsx    # Pencarian cepat, strip kategori, carousel baru, ringkasan pinjaman overdue-first
│   ├── BookshelfPage.tsx    # Rak kayu 9-slice, Grid, Tabel, batching (36 item), arsip, modal detail/edit
│   ├── LoansPage.tsx        # Pencatatan pinjaman, status overdue/dipinjam/kembali, undo, konfirmasi hapus
│   ├── ScannerPage.tsx      # Orkestrasi kamera/foto/manual ISBN, validasi checksum, preview metadata
│   ├── ReportsPage.tsx      # Statistik kesehatan katalog, distribusi kategori, ekspor CSV, tampilan cetak
│   └── SettingsPage.tsx     # Pengaturan perpustakaan, cadangan JSON/Cloud, RBAC Cloud, updater sistem
├── components/
│   ├── bookshelf/           # BookDetailModal.tsx, EditBookForm.tsx
│   ├── dashboard/           # QuickBookModal.tsx, RecentActivitySection.tsx
│   ├── loans/               # LoanFormModal.tsx, LoanPickerBookCard.tsx, LoanRowCard.tsx
│   ├── scanner/             # BarcodeScanner.tsx (dynamic @zxing), ScannerBookForm.tsx
│   ├── settings/            # AccountBackupSection.tsx, AppSystemSection.tsx, RoleAccessSection.tsx
│   ├── updater/             # PlayStoreUpdateProgress.tsx, UpdateBanner.tsx, UpdateDialog.tsx, DesktopUpdateBanner.tsx
│   ├── BrandMark.tsx        # Simbol merek vektor terpadu
│   ├── CategorySelect.tsx   # Picker kategori custom (portal + pencarian)
│   ├── DatePicker.tsx       # Kalender portal / bottom sheet mobile custom
│   ├── RoleSelect.tsx       # Picker peran & OptionSelect untuk jadwal cadangan
│   ├── StockBadge.tsx       # Indikator stok non-warna-saja
│   ├── ToastProvider.tsx    # Sistem notifikasi toast (maks. 2 toast simultan)
│   └── WoodenBookshelf.tsx  # Rak buku 9-slice berbasis aset SVG di src/assets/bookshelf/
├── hooks/
│   ├── useAppUpdater.ts     # Siklus update Android/OTA, Tauri Desktop, dan signal Web Push
│   ├── useDialogA11y.ts     # Focus trap & Escape handling dialog modal
│   └── useSearchShortcut.ts # Pintasan keyboard `/`
├── services/                # Integrasi data & hardware (libraryService, loanService, metadataService, pushService, updateService, updaterBridge, isbnValidator, codeResolver)
└── lib/                     # Utilitas murni, validator cadangan & keamanan (localBackup, cloudBackup, supabase, authErrors, bookColor, categoryColor, csv, loans, stock, userRole)
```

## 2. Code Splitting & Optimasi Bundle (`vite.config.ts`)

1. **Route-Level Lazy Loading (`src/App.tsx`):** Ketujuh halaman (`DashboardPage`, `BookshelfPage`, `LoansPage`, `ScannerPage`, `ReportsPage`, `SettingsPage`, `AuthPage`) dimuat lewat `React.lazy()`.
2. **Dynamic Fallback `@zxing/library` (`src/components/scanner/BarcodeScanner.tsx`):** `@zxing/library` tidak diimpor statis pada top-level, melainkan lewat `await import('@zxing/library')` di `startZxing` dan `onPickImage` ketika `BarcodeDetector` browser tidak tersedia.
3. **Manual Vendor Groups (`vite.config.ts`):** `build.rolldownOptions.output.codeSplitting.groups` memisahkan `vendor-react`, `vendor-supabase`, `vendor-native` (`@capacitor/*`, `@capacitor-firebase/*`, `@tauri-apps/*`), dan `vendor-zxing`.

**Hasil perubahan ukuran bundle terukur (Phase 1 baseline vs akhir Phase 4):**
- Entry `index-*.js`: `542.27 kB` -> **`107.61 kB`** (`31.13 kB` gzip)
- `ScannerPage-*.js`: `494.82 kB` -> **`44.09 kB`** (`11.83 kB` gzip), dengan chunk lazy `vendor-zxing` `454.03 kB` (`120.22 kB` gzip)
- Total build produksi bersih tanpa chunk `>500 kB`.

## 3. Alur Data & Integrasi Lintas Modul

- **Mode Switch (`src/lib/supabase.ts`):** `isSupabaseConfigured` membaca `VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY` saat build (`LOCK_SUPABASE_CONFIG = true` menonaktifkan override runtime melalui browser UI; UI `#koneksi` disembunyikan lewat `HIDE_DATABASE_CONNECTION_UI = true` di `SettingsPage.tsx`).
- **Role-Based Navigation (`src/App.tsx`):**
  - `Owner`, `Administrator`, `Librarian`: `['dashboard', 'books', 'loans', 'scanner', 'reports', 'settings']`
  - `Member`: `['dashboard', 'books', 'loans', 'scanner', 'settings']`
- **Metadata ISBN:** `ScannerBookForm` / `ScannerPage` memanggil `metadataService.ts`, yang mengarahkan ke Edge Function `book-metadata` (server-side lookup Open Library, Google Books, Perpustakaan Jakarta).
- **Integrasi Capacitor & Tauri:**
  - `dist/` dibangun sekali oleh Vite lalu disalin via `npx cap sync` ke `android/` dan `ios/` (`org.readowl.library`), serta dibundle ke installer desktop Windows/macOS via Tauri v2 (`src-tauri/`).
  - Update Android & Web memakai manifest bertanda tangan Ed25519 (`latest.json`, verifikasi terhadap `UPDATER_PUBLIC_KEY_B64` di `updateService.ts`), sementara Desktop memakai updater Tauri bertanda tangan minisign (`desktop/latest.json`).
