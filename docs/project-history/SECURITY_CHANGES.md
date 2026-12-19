# Security Changes — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Database & RBAC](./DATABASE_AND_RBAC.md) · [Phase 4](./PHASE_4_SECURITY_HARDENING.md)

## 1. Ringkasan Posisi Keamanan

Dokumen ini mencatat perubahan keamanan di sisi kode klien, Edge Functions, konfigurasi hosting, dan dependensi hingga Phase 5, melengkapi audit awal [SECURITY-AUDIT-2026-12-01.md](../reports/SECURITY-AUDIT-2026-12-01.md) dan [SECURITY-REMEDIATION.md](../reports/SECURITY-REMEDIATION.md).

## 2. Autentikasi & Mitigasi Email Enumeration

- **Sign-Up Least Privilege:** Trigger database `public.handle_new_auth_user()` ([20261129000000_least_privilege_signup.sql](../../supabase/migrations/20261129000000_least_privilege_signup.sql)) memberikan peran default `Member`, membatalkan migrasi menengah yang pernah memberi `Administrator` otomatis. `Owner` pertama hanya dapat dibuat operator lewat SQL Editor.
- **Mitigasi Enumerasi Login ([AuthPage.tsx](../../src/pages/AuthPage.tsx) & [check-login-email/index.ts](../../supabase/functions/check-login-email/index.ts)):**
  - Default pasca Phase 4 bersifat *fail-closed* anti-enumeration: ketika `signInWithPassword` gagal, browser tidak memanggil `check-login-email` dan menampilkan `"Email atau password tidak sesuai."`.
  - Di sisi server, fungsi `check-login-email` tetap mewajibkan rate-limit 6 req/60s per IP (`emailCheck.ts`), namun mengembalikan `{ exists: null }` secara default kecuali `ALLOW_LOGIN_EMAIL_ENUMERATION="true"` (server secret) dan `VITE_ENABLE_LOGIN_EMAIL_CHECK="true"` (build env) sama-sama diaktifkan pada deployment privat.
  - **Tindakan deploy wajib:** Perubahan pada `check-login-email/index.ts` baru aktif di runtime remote setelah menjalankan `npx supabase functions deploy check-login-email`.

## 3. Keamanan Konfigurasi Klien, CSP, & Logging

- **Kunci Klien (`src/lib/supabase.ts`):** `LOCK_SUPABASE_CONFIG = true` menonaktifkan penggantian endpoint Supabase dari browser. Klien secara eksplisit menolak string kunci berformat `sb_secret_` atau JWT dengan klaim `role === 'service_role'`.
- **Content Security Policy & HTTP Headers (`index.html` & `vercel.json`):**
  - `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` (di `vercel.json`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`.
- **Proteksi Backup JSON (`src/lib/localBackup.ts`):**
  - Ekspor menghapus `owner_id`, kunci Supabase, dan token sesi.
  - Impor menolak berkas `> 10 MB`, JSON rusak, tipe non-objek, atau `schemaVersion != 1`; mensanitasi `cover_url` (hanya `https:` atau `data:image/(jpeg|jpg|png|webp|gif);base64`, menolak `javascript:`, `file:`, `http:`, dan `data:image/svg+xml`); serta melakukan rollback atomik jika penulisan `localStorage` terinterupsi.
- **Kebersihan Log:** Pemindaian pada `src/` dan `supabase/functions/` tidak menemukan pencatatan `service_role`, kata sandi, atau token ke `console.*`; `book-metadata/index.ts` menerapkan `redactSecrets()` sebelum `console.warn`/`console.error`.

## 4. Edge Functions (`supabase/config.toml` & `supabase/functions/`)

| Fungsi | Gateway `verify_jwt` (`config.toml`) | Mekanisme Proteksi Server | Secret yang Dibutuhkan di Supabase |
| --- | --- | --- | --- |
| `book-metadata` | `true` | Wajib JWT + IP/user rate-limit 20 req/60s + validasi checksum ISBN + redaksi secret log | `GOOGLE_BOOKS_API_KEY` |
| `check-login-email` | `false` | Rate-limit IP 6 req/60s + default `{ exists: null }` anti-enumeration + RPC `check_email_registered` khusus `service_role` | `SUPABASE_SERVICE_ROLE_KEY` (bawaan); opsional `ALLOW_LOGIN_EMAIL_ENUMERATION` |
| `send-update-push` | `false` | Bearer token wajib cocok dengan `UPDATE_PUSH_SECRET` via perbandingan constant-time `secretsMatch`, validasi SemVer & SSRF endpoint guard (`endpointGuard.ts`) | `UPDATE_PUSH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, opsional `VAPID_SUBJECT` |

## 5. Status Kerentanan Dependensi (`npm audit`)

- **Ditutup di Phase 4 via `npm audit fix` (non-breaking):** `cross-spawn` (`7.1.2`, Critical), `websocket-driver` (`0.8.3`, High runtime), `minimatch` (`11.0.18`, Low), serta upgrade minor `@capacitor-firebase/messaging` (`8.6.0 -> 8.7.0`) dan `tar` (`7.5.22 -> 7.5.24`).
- **Tersisa dan Didokumentasikan:**
  - `npm audit --omit=dev`: `5 high` pada rantai `@grpc/grpc-js <= 1.13.5` -> `@firebase/firestore` -> `@firebase/firestore-compat` -> `firebase@12.19.0`. Tidak aktif di runtime MeelieFont karena kode tidak mengimpor Firestore/gRPC (perbaikan butuh `firebase@13.5.1` yang bersifat breaking terhadap peer `@capacitor-firebase/messaging@^12.6.0`).
  - `npm audit` penuh: ditambah `1 high` dev-only pada `tar <= 8.0.1` melalui `@capacitor/cli@^8.6.0` (tidak masuk ke bundle produksi).

## 6. Item Keamanan Pra-Rilis di Luar Kode (Dari Audit & Dokumentasi Terkait)

- Aktifkan **Confirm email** di Supabase Dashboard (`supabase/config.toml` hanya mematikan konfirmasi untuk stack CLI lokal).
- Rotasi key Google Books / Gemini historis bila masih aktif sebagaimana dicatat di [SECURITY-AUDIT-2026-12-01.md](../reports/SECURITY-AUDIT-2026-12-01.md).
- Aktifkan GitHub Secret Scanning dan Dependabot pada repositori GitHub.
- Deploy ulang Edge Function `check-login-email` dan jalankan [scripts/verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs) pada proyek staging terpisah.
