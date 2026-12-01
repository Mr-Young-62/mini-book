# BACKEND TODO — Audit, Fase Perbaikan, dan Log Verifikasi

> **Dokumen kerja persisten.** Setiap perbaikan yang selesai WAJIB dicentang di sini,
> disertai bukti (perintah + hasil) dan hash commit. Tujuannya supaya pekerjaan tidak
> "stuck" atau terulang antar sesi.
>
> - Terakhir diperbarui: **1 Desember 2026**
> - HEAD saat audit: `8e44626` (`fix: fall back when crypto.randomUUID is unavailable`)
> - Rilis terakhir: **v1.0.6** (Android + Desktop + Web sukses)
> - Project Supabase: `jrlpwmsgptayfymguhnl` (production, dipakai sebagai testing)
> - Status remote: **belum ada perubahan apa pun dari sesi ini** (semua query read-only).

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

## 1. Fakta live remote (bukti audit, read-only)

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
| B-01 | **CRITICAL** | loans | Simpan pinjaman selalu gagal: “Gagal menyimpan catatan pinjaman.” | Remote `loans` tidak punya `item_name`/`borrowed_at`; RPC & insert klien menulis kolom itu. RPC juga `SELECT b.stock_count` yang tidak ada → 42703, jatuh ke fallback insert yang juga 42703/PGRST204 | IN PROGRESS (Fase 1) |
| B-02 | **CRITICAL** | books/stok | Stok tidak konsisten antar perangkat; stok “hilang” setelah reload di HP lain | `books.stock_count` absen; `syncCloudStockCount` menelan error dan menyimpan override di `localStorage` | IN PROGRESS (Fase 1) |
| B-03 | HIGH | loans | Pinjaman bertanggal mundur (backdate) ditolak DB | constraint legacy `due_date >= loan_date` + `loans_return_date_check` | IN PROGRESS (Fase 1) |
| B-04 | HIGH | loans | Tidak bisa pinjam item non-buku; hard-delete buku gagal | `loans.book_id NOT NULL` + FK `RESTRICT` (migrasi menghendaki nullable + `SET NULL`) | IN PROGRESS (Fase 1) |
| B-05 | HIGH | loans | Stok multi-eksemplar tidak bisa dipinjam >1 | unique index `loans_one_active_loan_per_book` | IN PROGRESS (Fase 1) |
| B-06 | MEDIUM | RPC | Pinjaman bisa dibuat untuk `book_id` yang tidak dimiliki/tidak ada (stock check dilewati diam-diam) | `create_loan_atomic`: `IF FOUND` tanpa `ELSE RAISE` | IN PROGRESS (Fase 1) |
| B-07 | MEDIUM | client | Error schema lain bisa disamarkan sebagai “kolom stok belum ada” | `isMissingStockColumnError` mencocokkan **semua** `42703`/`PGRST204` (loanService) dan message apa pun (libraryService) | TODO |
| B-08 | MEDIUM | client | User mengira stok tersimpan di cloud padahal hanya lokal | `syncCloudStockCount` tidak memberi sinyal gagal | TODO |
| B-09 | MEDIUM | books | Buku baru selalu stok 1 di server | `add_book_atomic` tidak punya `p_stock_count` | TODO |
| B-10 | LOW | loans | Baris pinjaman lama tampil tanpa judul/tanggal pinjam | `getLoans()` `select('*')` mengembalikan baris legacy tanpa `item_name`/`borrowed_at` | TODO |
| B-11 | LOW | auth | `request_library_access` selalu raise (dead code) | signup auto-assign `Member` → `current_user_role() IS NOT NULL` | TODO |
| B-12 | LOW | storage | Upload cover tidak pernah jalan | bucket `book-covers` tidak ada; UI belum memakai `data:` URL | TODO |
| B-13 | LOW | edge | Rate limit tidak global antar isolate | limiter in-memory | WONTFIX (dokumentasikan) |
| B-14 | HIGH (security) | secrets | Key pernah bocor & belum dirotasi | riwayat git + `.env` lama | BLOCKED (aksi user) |
| B-15 | INFO | roles | Hanya `Administrator`; `Owner`/`Librarian`/`Member` tidak terpakai di data | seed/registrasi | WONTFIX (by design sementara) |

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
- [ ] **ACC user** → apply ke remote (`supabase db push` atau SQL via dashboard)
- [ ] Verifikasi pasca-apply:
  - [ ] `information_schema.columns` menunjukkan `stock_count`, `item_name`, `borrowed_at`
  - [ ] `pg_constraint` hanya menyisakan `loans_due_after_borrowed`
  - [ ] `pg_indexes` tanpa `loans_one_active_loan_per_book`
  - [ ] Insert pinjaman backdate via RPC berhasil
  - [ ] Pinjaman kedua untuk buku stok 1 ditolak dengan pesan stok
  - [ ] `book_id` palsu ditolak dengan `RAISE`
- [ ] Update `docs/reports/PROGRESS.md` / `PENDING-CHECKS.md` bila relevan

**Bukti selesai:** output query + commit hash migrasi.

---

### FASE 2 — Hardening klien (bisa dikerjakan tanpa remote)

- [ ] Sempitkan `isMissingStockColumnError` (loanService + libraryService): wajib `message` mengandung `stock_count`
- [ ] `syncCloudStockCount`: laporkan kegagalan (log/telemetry), jangan diam
- [ ] `getLoans`: normalisasi baris (fallback `item_name` dari join buku bila perlu, `borrowed_at` dari `created_at`)
- [ ] Audit `isMissingLoansTableError` agar tidak menelan error lain
- [ ] Unit test untuk matcher error + normalisasi loan
- [ ] `npx tsc --noEmit` + `npx vitest run` hijau

---

### FASE 3 — RPC & data model (butuh ACC, setelah Fase 1)

- [ ] `add_book_atomic` + `p_stock_count INTEGER DEFAULT 1` (fix B-09)
- [ ] `update_book_atomic` + `p_stock_count` (opsional, sinkron dengan form edit)
- [ ] Klien kirim `p_stock_count` saat tambah/ubah buku
- [ ] Hapus fallback manual insert di `loanService` (atau pertahankan hanya untuk instance tanpa RPC, dengan peringatan)
- [ ] Verifikasi `RETURNS loans` masih cocok setelah drop kolom legacy

---

### FASE 4 — Kebersihan keamanan & operasional (aksi user / keputusan)

- [ ] Rotasi secret: Supabase publishable key, `VITE_GOOGLE_BOOKS_API_KEY`, `GEMINI_API_KEY`, token CLI, isi `.env`
- [ ] Rotasi password keystore lokal (`changeit`) — atau hapus keystore lokal agar tidak dipakai
- [ ] Putuskan `request_library_access`: hapus RPC/UI (dead) atau ubah alur signup
- [ ] Putuskan storage cover: buat bucket `book-covers` + policy, atau hapus jalur upload mati
- [ ] Pastikan `UPDATE_PUSH_SECRET` dirotasi bila pernah terekspos
- [ ] Verifikasi pengaturan dashboard Auth (signup/konfirmasi email) — tidak bisa dicek dari repo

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

---

## 5. Item terblokir

| Item | Blocker | Tindakan user |
|---|---|---|
| Uji update in-app di HP | tidak ada perangkat/emulator | colok HP dengan USB debugging / sediakan AVD |
| Build iOS native | butuh macOS + Xcode | jalankan di Mac |
| Rotasi secret | akses dashboard Google/Supabase/Gemini | rotasi manual |
| Pengaturan Auth dashboard | tidak terlihat dari repo | cek di dashboard Supabase |
| Apply migrasi remote | butuh ACC | balas “acc fase 1” |

---

## 6. Log verifikasi

| Tanggal | Item | Perintah | Hasil | Commit |
|---|---|---|---|---|
| 2026-12-01 | Audit remote (read-only) | `npx supabase db query --remote --read-only ...` | `books.stock_count` absen; `loans` legacy; RPC menulis kolom yang tidak ada | — |
| 2026-12-01 | Baseline rilis v1.0.6 | `gh run list`, `curl latest.json`, `apksigner verify` | APK versionCode `1000006`, signature manifest valid, sertifikat sama dengan v1.0.5 (`3da408f0…`) | tag `v1.0.6` |
| 2026-12-01 | Baseline lokal | `tsc`, `vitest`, `build`, `cap sync`, `assembleRelease` | semua lulus (141/141 test) | `8e44626` |
| 2026-12-01 | Migrasi Fase 1 dibuat + review manual | — | `20261201000000_reconcile_loans_and_stock.sql` siap; belum di-apply ke remote (menunggu ACC) | (lihat commit berikutnya) |

---

## 7. Ringkasan satu paragraf

Remote database mengalami **drift schema**: kolom `books.stock_count` tidak ada dan tabel `loans`
masih bentuk lama, sementara kode + RPC sudah memakai bentuk baru. Akibatnya **semua pembuatan
pinjaman gagal** dan **stok tidak tersimpan di server**. Perbaikan harus dimulai dari migrasi
rekonsiliasi schema (Fase 1), lalu hardening klien (Fase 2) dan penyesuaian RPC stok (Fase 3).
