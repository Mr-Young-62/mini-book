# Phase 3 — Production Verification & Release Readiness

> Nav: [Index](./README.md) · [Phase 2](./PHASE_2_QUALITY_POLISH.md) · [Phase 4](./PHASE_4_SECURITY_HARDENING.md)

## 1. Tujuan & Ruang Lingkup

Phase 3 memeriksa kesiapan rilis produksi dengan fokus pada:
1. Investigasi dan perbaikan 21 warning ESLint tanpa mematikan aturan.
2. Audit keamanan konfigurasi, `npm audit`, logging, headers, serta Edge Functions (`supabase/config.toml`).
3. Verifikasi alur cadangan & pemulihan JSON (*backup/restore*), termasuk penolakan berkas rusak & skema tidak kompatibel.
4. Penyusunan runbook kesiapan rilis, pemulihan, dan *rollback* ([docs/reports/RELEASE-READINESS.md](../reports/RELEASE-READINESS.md)).

## 2. Kondisi Sebelum Perubahan

- `eslint src` melaporkan **21 warning**: 8 `react-hooks/exhaustive-deps` di `App.tsx`, `CategorySelect.tsx`, `BarcodeScanner.tsx`, `LoansPage.tsx`, `SettingsPage.tsx`, dan 13 `no-useless-assignment` di `bookColor.ts`.
- Pengujian `cloudBackup.test.ts` baru menguji `saveBackupToSupabase`, belum menguji `loadLatestCloudBackup` (valid & korup) dan `deleteCloudBackup`; E2E belum menguji penolakan JSON rusak, penolakan `schemaVersion: 99`, penghapusan data lokal, serta restore round-trip.
- Belum ada dokumen runbook rilis & rollback terpadu di `docs/reports/`.

## 3. Perbaikan & Perubahan yang Dilakukan

- **Penghapusan 21 Warning ESLint Secara Aman:**
  - [App.tsx](../../src/App.tsx): menambahkan `notify` (stabil dari `ToastProvider`) pada listener `onAuthStateChange`, serta mengekstrak `sessionUserId = session?.user.id ?? null` agar efek `current_user_role` dan `runScheduledCloudBackupIfDue` tidak memicu ulang saat `TOKEN_REFRESHED`.
  - [CategorySelect.tsx](../../src/components/CategorySelect.tsx): memakai `highlightedIndexRef` saat fokus awal menu desktop agar navigasi panah tidak mengulang efek fokus buka-menu.
  - [BarcodeScanner.tsx](../../src/components/scanner/BarcodeScanner.tsx): menambahkan `isProcessing` ke `emit` `useCallback` (memperbaiki stale closure) dan `resetScanState` ke `useEffect`.
  - [LoansPage.tsx](../../src/pages/LoansPage.tsx): membungkus `loadData` dengan `useCallback` + `onLoansChangedRef`.
  - [SettingsPage.tsx](../../src/pages/SettingsPage.tsx): membungkus `loadRoleManagement` dengan `useCallback(..., [showRoleManagement])`.
  - [bookColor.ts](../../src/lib/bookColor.ts): menghapus nilai inisial dummy `= 0` pada variabel `h` dan `cr..wb` yang memang terisi penuh pada setiap cabang.
- **Perluasan Uji Backup & Error Recovery:**
  - [cloudBackup.test.ts](../../src/lib/cloudBackup.test.ts): menambah 2 unit test untuk `loadLatestCloudBackup` (berhasil, kosong, korup `schemaVersion: 99`) dan `deleteCloudBackup`.
  - [e2e/library-flows.spec.ts](../../e2e/library-flows.spec.ts): menambah verifikasi upload `malformed.json` (`Format berkas bukan JSON yang valid.`), `incompatible-schema.json` (`Versi skema cadangan (99) tidak didukung.`), wipe data (`0 buku` / `0 pinjaman`), lalu restore berkas unduhan asli kembali ke `3 buku`, `1 pinjaman`, dan `'Clean Code'`.
- **Dokumentasi Kesiapan Rilis:**
  - Membuat [docs/reports/RELEASE-READINESS.md](../reports/RELEASE-READINESS.md) dan menautkannya dari [docs/README.md](../README.md).

## 4. Hasil Aktual & Batasan Phase 3

- **Terverifikasi Lokal:** `npm run lint` (**0 error, 0 warning**), `npm test` (`34` file / `199` tests passed), `npm run build` (`777ms`, 0 warning chunk), `npm run test:e2e` (`1 passed` dalam `40.7s`), `npx --no-install cap copy` sukses.
- **Audit Dependensi & Temuan Terbuka:** `npm audit` masih menunjukkan 9 kerentanan (`cross-spawn` critical, `minimatch` low, `tar`/`websocket-driver`/`@grpc/grpc-js` high), dan `check-login-email` masih aktif secara default pada kegagalan login — mendorong eksekusi **Phase 4**.
- **Keputusan Akhir Phase 3:** `CONDITIONALLY READY`.
