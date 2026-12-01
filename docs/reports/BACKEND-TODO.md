# BACKEND TODO — Audit, Fase Perbaikan, dan Log Verifikasi

> **Dokumen kerja persisten.** Setiap perbaikan yang selesai WAJIB dicentang di sini,
> disertai bukti (perintah + hasil) dan hash commit. Tujuannya supaya pekerjaan tidak
> "stuck" atau terulang antar sesi.
>
> - Terakhir diperbarui: **1 Desember 2026**
> - HEAD saat audit: `8e44626` (`fix: fall back when crypto.randomUUID is unavailable`)
> - Rilis terakhir: **v1.0.6** (Android + Desktop + Web sukses)
> - Project Supabase: `jrlpwmsgptayfymguhnl` (production, dipakai sebagai testing)
> - Status remote: **Fase 1 sudah di-apply** (2026-12-01). Migrasi `20261201000000` dan
>   `20261201000100` tercatat di riwayat remote; verifikasi struktur + RPC lulus.
> - Fase 2 (hardening klien): **DONE** — commit `9983db7`, 149/149 test, build hijau.
> - Fase 3 (RPC stok): **DONE** — migrasi `20261201000200` **applied** 2026-12-01 (commit
>   `cacfac0`); 2 overload baru + overload lama tetap ada; uji RPC tambah/ubah stok lulus.
> - Fase 4 (keamanan): audit remote selesai (Edge Functions + migration history + bucket). Bucket
>   cover + policy per-owner **applied & teruji** 2026-12-01. Rotasi key = aksi user.
> - Audit keamanan menyeluruh (read-only): `docs/reports/SECURITY-AUDIT-2026-12-01.md`.

---

## 0. Cara memakai dokumen ini

1. Kerjakan fase berurutan. Fase 1 wajib selesai sebelum fase 3.
2. Satu item = satu centang. Jangan centang sebelum bukti verifikasi ada.
3. Setelah item selesai, tambahkan baris di **§6 Log Verifikasi**:
   `tanggal | item | perintah | hasil | commit`.
4. Perubahan remote (migration/push) **butuh ACC eksplisit dari user**. Commit lokal boleh.
5. Kalau ada temuan baru saat mengerjakan, tambahkan ke tabel bug (§2), jangan diam-diam.

**Legenda status:** `TODO` · `IN PROGRESS` · `DONE` · `BLOCKED` (butuh akses/user) · `WONTFIX` (keputusan sadar)

---

## 1. Fakta live remote saat audit (SEBELUM Fase 1)

Diambil 1 Desember 2026 via `npx supabase db query --remote --read-only`.

| Fakta | Nilai | Dampak |
|---|---|---|
| `books.stock_count` | **tidak ada** | migrasi `20261127000000` tercatat tapi kolom absen → drift |
| `books` rows | 19 baris, 3 owner | katalog per-user (sesuai desain) |
| `loans` rows | 1 baris (warisan lama) | fitur pinjaman praktis tidak terpakai |
| Kolom `loans` | `id, owner_id, book_id, borrower_name, loaned_at, due_date, returned_at, notes, created_at, updated_at, loan_date, return_date` | **tidak ada** `item_name` / `borrowed_at` |
| `loans.book_id` | `NOT NULL`, FK `ON DELETE RESTRICT` | tidak bisa pinjaman non-buku; hard-delete buku terhalang |
| Constraint | `loans_due_date_check (due_date >= loan_date)`, `loans_return_date_check` | menolak pinjaman dengan tanggal mundur |
| Index | `loans_one_active_loan_per_book` UNIQUE `(owner_id, book_id) WHERE return_date IS NULL` | bentrok dengan model stok multi-eksemplar |
| RPC `create_loan_atomic` | ada, `SECURITY DEFINER`, `SET search_path=''` | body menulis `item_name`/`borrowed_at` + baca `b.stock_count` → **gagal runtime 42703** |
| RPC `add_book_atomic` | 13 argumen, **tanpa** `p_stock_count` | stok tidak pernah tersimpan di server |
| RPC `update_book_atomic` | ada, `SECURITY DEFINER` | idem (perlu dicek apakah menerima stok) |
| RLS `books`/`loans` | owner-only (`owner_id = auth.uid()`) | katalog privat per akun = **by design** (README) |
| Roles | hanya `Administrator` (4 user), tidak ada `Owner` | `current_user_role()` urut Owner→Administrator→Librarian→Member |
| Storage buckets | **kosong** | `COVER_BUCKET='book-covers'` tidak ada → jalur upload cover mati |
| Edge `book-metadata` | `verify_jwt=true`, rate limit 20/menit per `sub` (JWT) atau IP | in-memory per isolate, bukan global |
| Edge `send-update-push` | `verify_jwt=false` + shared secret `UPDATE_PUSH_SECRET` dibandingkan constant-time | aman secara desain, tapi secret harus dirotasi jika bocor |

---

## 2. Daftar bug (root cause + dampak)

| ID | Severity | Area | Gejala | Root cause | Status |
|---|---|---|---|---|---|
| B-01 | **CRITICAL** | loans | Simpan pinjaman selalu gagal: “Gagal menyimpan catatan pinjaman.” | Remote `loans` tidak punya `item_name`/`borrowed_at`; RPC & insert klien menulis kolom itu. RPC juga `SELECT b.stock_count` yang tidak ada → 42703, jatuh ke fallback insert yang juga 42703/PGRST204 | DONE (2026-12-01) |
| B-02 | **CRITICAL** | books/stok | Stok tidak konsisten antar perangkat; stok “hilang” setelah reload di HP lain | `books.stock_count` absen; `syncCloudStockCount` menelan error dan menyimpan override di `localStorage` | DONE (2026-12-01) |
| B-03 | HIGH | loans | Pinjaman bertanggal mundur (backdate) ditolak DB | constraint legacy `due_date >= loan_date` + `loans_return_date_check` | DONE (2026-12-01) |
| B-04 | HIGH | loans | Tidak bisa pinjam item non-buku; hard-delete buku gagal | `loans.book_id NOT NULL` + FK `RESTRICT` (migrasi menghendaki nullable + `SET NULL`) | DONE (2026-12-01) |
| B-05 | HIGH | loans | Stok multi-eksemplar tidak bisa dipinjam >1 | unique index `loans_one_active_loan_per_book` | DONE (2026-12-01) |
| B-06 | MEDIUM | RPC | Pinjaman bisa dibuat untuk `book_id` yang tidak dimiliki/tidak ada (stock check dilewati diam-diam) | `create_loan_atomic`: `IF FOUND` tanpa `ELSE RAISE` | DONE (2026-12-01) |
| B-07 | MEDIUM | client | Error schema lain bisa disamarkan sebagai "kolom stok belum ada" | `isMissingStockColumnError` mencocokkan **semua** `42703`/`PGRST204` (loanService) dan message apa pun (libraryService) | DONE (2026-12-01) |
| B-08 | MEDIUM | client | User mengira stok tersimpan di cloud padahal hanya lokal | `syncCloudStockCount` tidak memberi sinyal gagal | DONE (2026-12-01, warn + return false) |
| B-09 | MEDIUM | books | Buku baru selalu stok 1 di server | `add_book_atomic` tidak punya `p_stock_count` | DONE (2026-12-01, overload 14-arg) |
| B-10 | LOW | loans | Baris pinjaman lama tampil tanpa judul/tanggal pinjam | `getLoans()` `select('*')` mengembalikan baris legacy tanpa `item_name`/`borrowed_at` | DONE (data legacy sudah di-backfill) |
| B-11 | LOW | auth | `request_library_access` selalu raise (dead code) | signup auto-assign `Member` → `current_user_role() IS NOT NULL` | WONTFIX (2026-12-01, dipertahankan: fallback akun tanpa role + UI admin `list_library_access_requests` dipakai) |
| B-12 | LOW | storage | Upload cover tidak pernah jalan | bucket `book-covers` tidak ada; UI belum memakai `data:` URL | DONE (2026-12-01, bucket + policy per-owner applied) |
| B-13 | LOW | edge | Rate limit tidak global antar isolate | limiter in-memory | WONTFIX (dokumentasikan) |
| B-14 | HIGH (security) | secrets | Key pernah bocor & belum dirotasi | riwayat git + `.env` lama | BLOCKED (aksi user) |
| B-15 | INFO | roles | Hanya `Administrator`; `Owner`/`Librarian`/`Member` tidak terpakai di data | seed/registrasi | WONTFIX (by design sementara) |
| B-16 | **CRITICAL** | loans trigger | Setelah kolom legacy di-drop, semua insert pinjaman gagal `42703 record "new" has no field "loaned_at"` | trigger remote-only `sync_loans_date_columns` (tidak ada di riwayat migrasi) | DONE (migrasi `20261201000100`) |

Catatan: katalog privat per-user **bukan bug** (README). `has_role('Administrator')` sudah mencakup Owner/Super Admin di remote.

---

## 3. Rencana fase

### FASE 1 — Rekonsiliasi schema remote (prioritas #1, butuh ACC)

Tujuan: pinjaman & stok benar-benar jalan di server. Ini memblokir hampir semua bug lain.

- [x] Buat migrasi `supabase/migrations/20261201000000_reconcile_loans_and_stock.sql`
  - [x] `books`: tambah `stock_count INTEGER NOT NULL DEFAULT 1` + check `>= 1` (idempoten, cek `pg_constraint`)
  - [x] `loans`: tambah `item_name TEXT`, `borrowed_at DATE`
  - [x] Backfill: `item_name` dari `books.title` (fallback `'Item'`), `borrowed_at` dari `loan_date` → `loaned_at::date`
  - [x] Backfill `returned_at` dari `return_date` bila masih null
  - [x] Set `item_name`/`borrowed_at` `NOT NULL`
  - [x] `book_id` → nullable; FK → `ON DELETE SET NULL`
  - [x] Drop `loans_due_date_check`, `loans_return_date_check`; tambah `loans_due_after_borrowed CHECK (due_date >= borrowed_at)`
  - [x] Drop index `loans_one_active_loan_per_book` (+ guard untuk unique index lain yang memuat `book_id`)
  - [x] Drop kolom legacy `loaned_at`, `loan_date`, `return_date`
  - [x] `CREATE OR REPLACE FUNCTION create_loan_atomic` dengan `RAISE` bila `p_book_id` diisi tapi buku tidak ditemukan/tidak dimiliki (fix B-06, `ERRCODE=P0002` agar tidak tertukar dengan stok `P0001`)
  - [x] `NOTIFY pgrst, 'reload schema';`
- [x] Review migrasi — Docker tidak tersedia di mesin ini, jadi tidak ada dry-run lokal; review manual selesai (urutan backfill → constraint → drop kolom sudah benar; tidak ada trigger di `loans`)
- [x] **ACC user** → apply ke remote (`supabase db push --linked --yes`) — **DONE 2026-12-01**
- [x] Verifikasi pasca-apply:
  - [x] `information_schema.columns` menunjukkan `stock_count` (NOT NULL default 1), `item_name` (NOT NULL), `borrowed_at` (NOT NULL); `loaned_at`/`loan_date`/`return_date` hilang
  - [x] Constraint `loans`: hanya `loans_due_after_borrowed` + `loans_book_id_fkey` (`ON DELETE SET NULL`); `books_stock_count_check` ada
  - [x] `pg_indexes` tanpa `loans_one_active_loan_per_book`; `idx_loans_book_active` ditambahkan
  - [x] Insert pinjaman backdate via RPC berhasil (`borrowed_at 2026-11-28`, `due_date 2026-12-04`), lalu di-rollback
  - [x] Pinjaman kedua untuk buku stok 1 ditolak `P0001 insufficient stock`
  - [x] `book_id` palsu/tidak dimiliki ditolak `P0002 book not found or not owned by caller`
- [x] **Temuan saat verifikasi:** remote punya trigger `sync_loans_date_columns` (tidak ada di riwayat migrasi) yang menulis `NEW.loaned_at` → insert pinjaman gagal `42703`. Dibuat migrasi tambahan `20261201000100_drop_legacy_loan_date_trigger.sql` untuk drop trigger + function. Setelah itu tes RPC lulus.
- [x] Update dokumentasi status (`docs/reports/BACKEND-TODO.md`; `PROGRESS.md`/`PENDING-CHECKS.md` tidak diubah karena isinya sudah tercakup di sini)
- [x] Cek tidak ada sisa data uji: `loans` tetap 1 baris, function `_debug_stock` tidak ada, trigger tersisa hanya `loans_set_owner`

**Bukti selesai:** output query + commit hash migrasi.

---

### FASE 2 — Hardening klien (bisa dikerjakan tanpa remote)

- [x] Sempitkan `isMissingStockColumnError` (loanService + libraryService): wajib `message` mengandung `stock_count` → dipindah ke `src/lib/dbErrors.ts`
- [x] `syncCloudStockCount`: laporkan kegagalan via `console.warn` + return boolean (tidak lagi diam)
- [x] `getLoans`: normalisasi baris lewat `normalizeLoanRecord()` (fallback `item_name`/`borrowed_at` dari `created_at`)
- [x] Audit `isMissingLoansTableError` agar tidak menelan error lain (mis. `column "loans.item_name" does not exist` tidak lagi dianggap tabel hilang)
- [x] Tambah `isBookNotFoundRpcError` (P0002) + pesan ramah “Buku tidak ditemukan atau bukan milik akun ini.”
- [x] Unit test untuk matcher error (`dbErrors.test.ts`) + normalisasi loan (`loans.test.ts`)
- [x] `npx tsc --noEmit` (0 error), `npx vitest run` (149/149), `npm run build` — hijau

---

### FASE 3 — RPC & data model (DONE 2026-12-01)

- [x] `add_book_atomic` + `p_stock_count INT` (fix B-09) — overload baru 14 arg, validasi `>= 1` (`22023`)
- [x] `update_book_atomic` + `p_stock_count INT` — overload baru 15 arg, stok ditulis di transaksi yang sama
- [x] Klien kirim `p_stock_count` saat tambah/ubah buku (`libraryService.addBook` / `updateBook`); `syncCloudStockCount` dipertahankan sebagai safety
- [x] Overload lama (13/14 arg) **tetap ada** agar klien v1.0.6 tidak rusak; overload baru tanpa default arg → tidak ambigu
- [x] Grant: `REVOKE` dari `PUBLIC, anon`, `GRANT EXECUTE` hanya `authenticated` + `NOTIFY pgrst, 'reload schema'`
- [x] ACC user + apply `20261201000200_book_stock_rpc.sql` (`db push --linked --yes`)
- [x] Verifikasi: 4 signature ada (2 lama + 2 baru), ACL hanya `postgres` + `authenticated`
- [x] Uji RPC (rollback): tambah buku stok `7` → `stock_count=7`; ubah buku stok `2` → `stock_count=2`; tidak ada baris uji tersisa
- [x] `RETURNS loans` (create_loan_atomic) masih cocok setelah drop kolom legacy — dibuktikan oleh 3 pinjaman nyata yang berhasil dibuat pasca-Fase 1
- [ ] Fallback manual insert di `loanService` **sengaja dipertahankan** hanya untuk instance tanpa RPC (akan dihapus saat semua instance ≥ v1.0.7)

---

### FASE 4 — Kebersihan keamanan & operasional (aksi user / keputusan)

- [ ] Rotasi secret: Supabase publishable key, `VITE_GOOGLE_BOOKS_API_KEY`, `GEMINI_API_KEY`, token CLI, isi `.env`
  - [x] Hapus `GEMINI_API_KEY` + `VITE_GOOGLE_BOOKS_API_KEY` dari `.env` lokal (tidak dipakai kode)
  - [ ] Rotasi/revoke key lama di Google Cloud Console + AI Studio (repo **PUBLIC**, key ada di riwayat `.env`)
  - [ ] Set `GOOGLE_BOOKS_API_KEY` baru sebagai Supabase secret + deploy ulang `book-metadata`
- [ ] Rotasi password keystore lokal (`changeit`) — atau hapus keystore lokal agar tidak dipakai
  - Catatan: keystore **tidak pernah masuk repo** (tidak ada di riwayat); prioritas lebih rendah dari key API. Ganti password berarti re-encode `ANDROID_KEYSTORE_BASE64` + update `ANDROID_KEYSTORE_PASSWORD` di CI.
- [x] Putuskan `request_library_access`: **dipertahankan** — masih berfungsi untuk akun legacy tanpa role, dan UI admin memakai `list_library_access_requests`
- [x] Putuskan storage cover: buat bucket `book-covers` + policy tulis per-owner (`<uid>/...`), publik untuk baca — **applied 2026-12-01**
- [x] Verifikasi policy: insert folder sendiri lolos, insert folder user lain ditolak `42501`; 0 objek uji tersisa
- [x] Klien upload cover ke folder owner + kegagalan upload tidak lagi membatalkan simpan buku
- [x] Audit ulang Edge Functions remote (2026-12-01): hanya `book-metadata` (`verify_jwt=true`) dan `send-update-push` (`verify_jwt=false`, shared secret). Fungsi lama `admin`/`reports` **sudah tidak ada**.
- [x] Verifikasi migration history remote: **32/32 sinkron** (`migration list --linked`), tidak ada pending
- [ ] Pastikan `UPDATE_PUSH_SECRET` dirotasi bila pernah terekspos
- [ ] Verifikasi pengaturan dashboard Auth (signup/konfirmasi email) — tidak bisa dicek dari repo
- [x] Audit keamanan menyeluruh (read-only) → `docs/reports/SECURITY-AUDIT-2026-12-01.md`
- [ ] Revoke grant `TRUNCATE/TRIGGER/REFERENCES/MAINTAIN` dari `anon`/`authenticated` (migrasi baru, butuh ACC)
- [ ] Revoke EXECUTE fungsi trigger (`handle_new_auth_user`, `set_loan_owner`, `rls_auto_enable`) dari `PUBLIC, anon, authenticated`
- [ ] Aktifkan GitHub secret scanning + Dependabot, tambah `permissions: contents: read` di `ci.yml`
- [ ] `npm audit fix` + pindahkan build tool ke `devDependencies`

---

### FASE 5 — Verifikasi & rilis

- [ ] `npx tsc --noEmit` (0 error)
- [ ] `npx vitest run` (semua lulus)
- [ ] `npm run build`
- [ ] `npx cap sync android`
- [ ] Uji manual di perangkat: tambah buku (stok >1), pinjam 2 eksemplar, backdate, kembalikan, hapus buku
- [ ] Rilis `v1.0.7`: tag → CI Android/Desktop/Web → verifikasi `latest.json` signature + `versionCode` + sertifikat APK
- [ ] Update dokumen ini + `PROGRESS.md`

**Catatan blocker:** perangkat Android/emulator tidak tersedia di mesin ini (`adb devices` kosong) → uji in-app update di perangkat belum bisa dilakukan dari sini.

---

## 4. Keputusan yang sudah diambil

| Tanggal | Keputusan | Alasan |
|---|---|---|
| 2026-12-01 | Katalog privat per-user = **by design** | README; RLS owner-only; roles hanya untuk activity log |
| 2026-12-01 | Fase 1 (schema) = prioritas #1 | tanpanya, buat pinjaman & stok cloud mustahil |
| 2026-12-01 | `request_library_access` dianggap dead code | signup auto-assign `Member` |
| 2026-12-01 | `loans_one_active_loan_per_book` harus dihapus | bentrok dengan stok multi-eksemplar |
| 2026-12-01 | Rate limiter in-memory diterima | cukup untuk skala sekarang; dokumentasikan |
| 2026-12-01 | Trigger `sync_loans_date_columns` di-drop, bukan ditulis ulang | kolom legacy yang ia sinkronkan sudah dihapus; `borrowed_at`/`returned_at` kini ditulis langsung |
| 2026-12-01 | `request_library_access` **dipertahankan** | bukan dead code untuk akun tanpa role; UI admin memakai `list_library_access_requests` |
| 2026-12-01 | Bucket `book-covers` publik + policy tulis per folder `<uid>/...` | cover harus bisa dibaca lintas perangkat; tulis dibatasi owner agar tidak saling timpa |
| 2026-12-01 | Kegagalan upload cover **tidak** membatalkan simpan buku | katalog tetap bisa jalan walau storage bermasalah; user diberi `console.warn` |

---

## 5. Item terblokir

| Item | Blocker | Tindakan user |
|---|---|---|
| Uji update in-app di HP | tidak ada perangkat/emulator | colok HP dengan USB debugging / sediakan AVD |
| Build iOS native | butuh macOS + Xcode | jalankan di Mac |
| Rotasi secret | akses dashboard Google/Supabase/Gemini | rotasi manual |
| Pengaturan Auth dashboard | tidak terlihat dari repo | cek di dashboard Supabase |

---

## 6. Log verifikasi

| Tanggal | Item | Perintah | Hasil | Commit |
|---|---|---|---|---|
| 2026-12-01 | Audit remote (read-only) | `npx supabase db query --remote --read-only ...` | `books.stock_count` absen; `loans` legacy; RPC menulis kolom yang tidak ada | — |
| 2026-12-01 | Baseline rilis v1.0.6 | `gh run list`, `curl latest.json`, `apksigner verify` | APK versionCode `1000006`, signature manifest valid, sertifikat sama dengan v1.0.5 (`3da408f0…`) | tag `v1.0.6` |
| 2026-12-01 | Baseline lokal | `tsc`, `vitest`, `build`, `cap sync`, `assembleRelease` | semua lulus (141/141 test) | `8e44626` |
| 2026-12-01 | Migrasi Fase 1 dibuat + review manual | — | `20261201000000_reconcile_loans_and_stock.sql` siap | `bece61a` |
| 2026-12-01 | Apply migrasi Fase 1 | `npx supabase db push --linked --yes` | `20261201000000_reconcile_loans_and_stock.sql` applied | — |
| 2026-12-01 | Verifikasi struktur | `information_schema.columns`, `pg_constraint`, `pg_indexes` | `stock_count/item_name/borrowed_at` ada & NOT NULL; constraint legacy hilang; unique index legacy hilang; FK `SET NULL` | — |
| 2026-12-01 | Tes RPC: buku tidak dimiliki | `create_loan_atomic(gen_random_uuid(), …)` + rollback | ditolak `P0002 book not found or not owned by caller` | — |
| 2026-12-01 | Tes RPC: backdate | `create_loan_atomic(book, …, CURRENT_DATE-3, CURRENT_DATE+3)` + rollback | berhasil, `borrowed_at 2026-11-28` | — |
| 2026-12-01 | Tes RPC: stok habis | `create_loan_atomic(book stok 1 yang aktif, …)` + rollback | ditolak `P0001 insufficient stock` | — |
| 2026-12-01 | Drift trigger ditemukan & diperbaiki | `pg_trigger` + tes RPC gagal `42703` | migrasi `20261201000100_drop_legacy_loan_date_trigger.sql` applied; trigger `sync_loans_date_columns` hilang | — |
| 2026-12-01 | Cek sisa data uji | `SELECT count(*) FROM loans`, `pg_proc`, `pg_trigger` | 1 baris (data asli), function debug hilang, trigger hanya `loans_set_owner` | — |
| 2026-12-01 | Fase 2: matcher error + normalisasi loan + feedback stok | `npm run lint`, `npm test`, `npm run build` | 0 error TS; 149/149 test; build sukses | `9983db7` |
| 2026-12-01 | Apply migrasi Fase 3 | `npx supabase db push --linked --yes` | `20261201000200_book_stock_rpc.sql` applied | `cacfac0` |
| 2026-12-01 | Verifikasi signature + grant Fase 3 | `pg_proc` + `proacl` | 4 signature (lama + baru); ACL `postgres=X | authenticated=X` | — |
| 2026-12-01 | Uji RPC stok (rollback) | `add_book_atomic(...,7)` lalu `update_book_atomic(...,2)` | `stock_after_add=7`, `stock_after_update=2`; rollback bersih | `cacfac0` |
| 2026-12-01 | Cek data asli pasca-Fase 3 | `count(*) books/loans`, baris uji | 19 buku (stok default semua), 0 baris uji, 3 pinjaman nyata | — |
| 2026-12-01 | Fase 4: audit Edge Functions remote | `functions list` | hanya `book-metadata` + `send-update-push`; `admin`/`reports` sudah tidak ada | — |
| 2026-12-01 | Fase 4: verifikasi migrasi remote | `migration list --linked` | 32 lokal = 32 remote, tidak ada pending | — |
| 2026-12-01 | Fase 4: cek bucket storage | `SELECT * FROM storage.buckets` | 0 bucket → upload cover pasti gagal | — |
| 2026-12-01 | Fase 4: siapkan bucket cover + path aman | `tsc`, `vitest` (154/154), `build` | 0 error; test `buildCoverObjectPath` lulus | `a486e44` |
| 2026-12-01 | Fase 4: apply bucket cover | `npx supabase db push --linked --yes` | `20261201000300_book_covers_bucket.sql` applied | — |
| 2026-12-01 | Fase 4: verifikasi bucket + policy | `storage.buckets`, `pg_policies` | bucket publik 5 MB (`jpeg/png/webp`); 3 policy `authenticated` untuk folder owner | — |
| 2026-12-01 | Fase 4: uji RLS storage (rollback) | insert `storage.objects` sebagai `authenticated` | folder sendiri lolos; folder user lain ditolak `42501`; 0 objek uji tersisa | — |
| 2026-12-01 | Audit keamanan menyeluruh (read-only) | query RLS/ACL/fungsi + `npm audit` + cek workflow/Android/CSP | tidak ada temuan kritis di app/RLS; P0 = rotasi key bocor; P1 = grant berlebih & trigger function | — |

---

## 7. Ringkasan satu paragraf

Remote database semula mengalami **drift schema**: kolom `books.stock_count` tidak ada dan tabel
`loans` masih bentuk lama, sementara kode + RPC sudah memakai bentuk baru. Akibatnya **semua
pembuatan pinjaman gagal** dan **stok tidak tersimpan di server**. **Fase 1 sudah selesai**
(2026-12-01): schema direkonsiliasi, data legacy di-backfill, trigger remote-only yang menghalangi
insert di-drop, dan tes RPC (backdate, stok habis, buku tidak dimiliki) lulus. **Fase 2 juga
selesai**: matcher error dipersempit, `syncCloudStockCount` tidak lagi diam saat gagal, baris loan
dinormalisasi, dan 149 unit test lulus. **Fase 3 selesai dan sudah di-apply**: `add_book_atomic` /
`update_book_atomic` kini menerima `p_stock_count` (overload lama tetap ada untuk klien v1.0.6), dan
uji RPC menulis stok 7 lalu 2 dengan rollback bersih. **Fase 4** sudah diaudit: remote hanya punya
2 Edge Function (fungsi lama `admin`/`reports` hilang), riwayat migrasi 32/32 sinkron, dan tidak ada
bucket storage — penyebab upload cover gagal. Perbaikannya (bucket `book-covers` + policy tulis
per-owner + path `<uid>/...`) sudah **applied dan teruji** (folder sendiri lolos, folder lain
ditolak `42501`). Rotasi key Google/Gemini tetap aksi user karena repo publik. Berikutnya:
**Fase 5** — verifikasi penuh dan rilis **v1.0.7**.

