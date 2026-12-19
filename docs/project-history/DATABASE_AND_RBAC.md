# Database & RBAC — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Security Changes](./SECURITY_CHANGES.md) · [Developer Handover](./DEVELOPER_HANDOVER.md)

## 1. Ringkasan Skema & Daftar Migrasi (`supabase/migrations/`)

Terdapat **35 berkas migrasi SQL** berurutan dari skema awal hingga fitur backup cloud:
- `20261102000000_initial_schema.sql`, `20261102000001_functions.sql` — Skema awal bibliografi, peran, dan helper fungsi.
- `20261104000000_circulation_logic.sql`, `20261104190500_disable_circulation.sql`, `20261105163600_rebrand_meeliefont.sql` — Penyesuaian model sirkulasi awal & rebrand ke MeelieFont.
- `20261118000000_security_hardening.sql` s/d `20261118000400_fix_book_upsert_soft_delete.sql` — Pengetatan RLS, soft delete buku (`deleted_at`), dan perbaikan upsert pada partial unique index.
- `20261119000000_push_subscriptions.sql` s/d `20261119000700_auth_role_repair.sql` — Tabel `push_subscriptions`, penghapusan tabel legacy `physical_copies` & `members`, atomik update buku, trigger registrasi, kebijakan profil, serta isolasi katalog privat per `owner_id`.
- `20261126000000_create_loans.sql` s/d `20261126000500_lock_library_role_rpcs.sql` — Tabel `loans` dan iterasi penguncian RPC peran.
- `20261127000000_book_stock_count.sql`, `20261128000000_create_loan_atomic.sql` — Dukungan `stock_count` buku dan pembuatan pinjaman atomik `create_loan_atomic`.
- `20261129000000_least_privilege_signup.sql` — Mengembalikan `handle_new_auth_user()` agar pendaftar baru selalu mendapat peran least-privilege **`Member`** (menggantikan `20261126000300`).
- `20261129000100_lock_library_role_rpcs_authenticated.sql` — Memberikan `EXECUTE` pada `set_library_user_role(UUID, TEXT)`, `list_library_role_assignments()`, dan `list_library_access_requests()` ke `authenticated` (tetap dicabut dari `anon`/`PUBLIC`) karena penjagaan hak dilakukan secara internal via `SECURITY DEFINER`.
- `20261201000000_reconcile_loans_and_stock.sql` s/d `20261201000400_revoke_excess_privileges.sql` — Rekonsiliasi stok/pinjaman, RPC stok, bucket storage `book-covers` (`owner_id` prefix isolation), serta pencabutan privilege `TRUNCATE`, `TRIGGER`, `REFERENCES`, `MAINTAIN` dari `anon`/`authenticated`.
- `20261202000000_check_email_registered_rpc.sql` — Fungsi `check_email_registered(TEXT)` khusus `service_role`.
- `20261203000000_cloud_library_backups.sql` — Tabel `public.backups` (RLS strict `owner_id = (SELECT auth.uid())`, constraint `schema_version = 1` dan `app = 'MeelieFont'`).

## 2. Hubungan Peran, Izin UI, & Penjagaan Server

| Peran | Label UI (`src/lib/userRole.ts`) | Tab UI Terbuka (`src/App.tsx`) | Izin Profil & Role (`SettingsPage.tsx`) | Otorisasi Backend (Postgres / RLS) |
| --- | --- | --- | --- | --- |
| `Owner` | Pemilik | `dashboard`, `books`, `loans`, `scanner`, `reports`, `settings` | Kelola peran semua staf termasuk `Owner`; edit profil perpustakaan | `public.has_role('Administrator')` lolos; boleh assign/ubah `Owner` kecuali menurunkan `Owner` terakhir |
| `Administrator` | Admin Perpustakaan | `dashboard`, `books`, `loans`, `scanner`, `reports`, `settings` | Kelola peran non-`Owner`; edit profil perpustakaan | `public.has_role('Administrator')` lolos; **diblokir** server jika mencoba assign/ubah `Owner` |
| `Librarian` | Petugas | `dashboard`, `books`, `loans`, `scanner`, `reports`, `settings` | Tidak bisa mengelola peran atau mengedit profil perpustakaan | RLS katalog/pinjaman milik sendiri; panggilan ke `set_library_user_role` ditolak |
| `Member` | Anggota | `dashboard`, `books`, `loans`, `scanner`, `settings` (tanpa `reports`) | Tidak bisa mengelola peran atau mengedit profil perpustakaan | Role default pendaftaran baru; panggilan RPC admin ditolak; katalog, `backups`, dan `book-covers` terisolasi `owner_id` |

## 3. Verifikasi yang Sudah Dilakukan vs Yang Membutuhkan Staging

- **Sudah Diverifikasi via Inspeksi Kode & Migrasi:**
  - Kebijakan RLS `books`, `loans`, `profiles`, `user_roles`, `push_subscriptions`, `backups`, serta storage `book-covers`.
  - Sinkronisasi `README.md` dan `SettingsPage.tsx` (`RoleAccessSection` hanya dirender saat `cloudMode && canManageRoles`).
  - Bukti audit historis sebelum Phase 2 tercatat di [SECURITY-AUDIT-2026-12-01.md](../reports/SECURITY-AUDIT-2026-12-01.md) §3.
- **Belum Diverifikasi Live (Membutuhkan Proyek Supabase Staging Terpisah):**
  - Pengujian multi-akun end-to-end terbaru dengan 4 akun (`Owner`, `Administrator`, `Member A`, `Member B`) melalui skrip [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs): signup least-privilege, isolasi baca/tulis `backups` & `book-covers`, penolakan eskalasi `Member`, perlindungan `Owner`, `refreshSession()`, dan `signOut()`.
