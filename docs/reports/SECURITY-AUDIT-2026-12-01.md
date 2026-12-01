# Security Audit — MeelieFont (mini-book)

> **Tanggal:** 1 Desember 2026
> **Metode:** read-only. Tidak ada perubahan remote, tidak ada nilai secret yang dicetak.
> **Cakupan:** Supabase remote (`jrlpwmsgptayfymguhnl`), repo lokal, konfigurasi Android,
> CI workflow, dan `npm audit`.
> **Status repo:** `main` lokal, **belum di-push** (ahead 10 saat audit).

---

## 1. Ringkasan eksekutif

**Tidak ada temuan kritis pada aplikasi atau RLS.** Data katalog/pinjaman terlindungi
owner-only, fungsi `SECURITY DEFINER` memakai `search_path` tetap, dan eskalasi role dijaga.
Risiko terbesar ada di **luar kode**: key API yang bocor di riwayat Git repo **publik**.

| Prioritas | Temuan | Status |
|---|---|---|
| **P0** | 2 key API bocor di riwayat `.env` repo publik | **BELUM** (aksi user) |
| **P0** | Signup terbuka + konfirmasi email mati (config lokal; cek dashboard) | **BELUM** (aksi user) |
| **P1** | `anon`/`authenticated` punya grant `TRUNCATE`/`TRIGGER`/`REFERENCES` | belum |
| **P1** | Fungsi trigger bisa dieksekusi `anon` | belum |
| **P1** | GitHub secret scanning + Dependabot mati | **BELUM** (aksi user) |
| **P2** | Dependency: 1 critical (dev-only) + 5 high (firestore/grpc, tidak diimpor) | belum |
| **P2** | Keystore password lemah; private key di folder proyek | belum |

**Verdict:** aman untuk dirilis **setelah P0**. Temuan P1/P2 tidak mengekspos data user saat ini,
tetapi layak ditutup sebelum repo dipakai lebih luas.

---

## 2. Temuan detail

### SEC-01 — HIGH — Key API bocor di riwayat Git repo PUBLIK

- Repo: `Mr-Young-62/mini-book` (**public**).
- `.env` pernah ter-commit di `c64df66` dan `534a3ac`, memuat:
  `GEMINI_API_KEY` (53 char) dan `VITE_GOOGLE_BOOKS_API_KEY` (39 char).
- Tidak ada `SERVICE_ROLE`, `VAPID_PRIVATE`, atau `UPDATE_PUSH_SECRET` di riwayat.
- `.env` lokal sudah dibersihkan dari kedua key tersebut.

**Dampak:** siapa pun bisa memakai key Google Books (quota theft) dan Gemini (biaya).
Bukan akses ke database user, tapi risiko finansial/abuse.

**Tindakan user (wajib):**
1. Revoke `GEMINI_API_KEY` di Google AI Studio (kode sudah tidak memakainya).
2. Buat key Google Books baru, batasi ke **Google Books API** saja.
3. Simpan nilai baru ke file lokal (jangan ke chat), lalu jalankan
   `npx supabase secrets set --env-file <file>` + `npx supabase functions deploy book-metadata`.
4. Setelah terbukti jalan, hapus key lama di Google Cloud Console.
5. Opsional: bersihkan riwayat Git setelah key lama mati (butuh `git filter-repo` + force-push,
   koordinasi semua clone).

### SEC-02 — MEDIUM — Signup terbuka & konfirmasi email mati

`supabase/config.toml` (config lokal) menunjukkan:

```text
enable_signup = true
[auth.email] enable_signup = true, enable_confirmations = false
```

Jika dashboard remote memakai setting yang sama: siapa pun bisa membuat akun tanpa verifikasi
email. Signup hanya memberi role `Member` (RLS owner-only), jadi **tidak** membuka data user lain.
Risiko praktis: spam akun, spam `activity_logs`/`access_requests`/`push_subscriptions`.

**Rekomendasi:** aktifkan **Confirm email**, pertimbangkan CAPTCHA/rate limit signup, atau
matikan signup publik jika akun dibuat manual oleh admin.

### SEC-03 — LOW/MEDIUM — Grant berlebih untuk `anon`/`authenticated`

ACL tabel `public` (contoh): `anon=Dxtm/postgres, authenticated=arwdDxtm/postgres`.

- `D` = TRUNCATE, `x` = REFERENCES, `t` = TRIGGER, `m` = MAINTAIN.
- `anon` **tidak** punya SELECT/INSERT/UPDATE/DELETE; `authenticated` punya (dibatasi RLS).
- PostgREST tidak mengekspos TRUNCATE/TRIGGER, jadi belum menjadi jalur serangan langsung.
  Tetap layak dicabut (defense-in-depth).

**Rekomendasi migrasi (butuh ACC):**

```sql
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
```

`authenticated` tetap memegang SELECT/INSERT/UPDATE/DELETE agar aplikasi jalan.

### SEC-04 — LOW — Fungsi trigger dapat dieksekusi `anon`

`anon` punya EXECUTE pada `handle_new_auth_user()`, `set_loan_owner()`, `rls_auto_enable()`.
Ketiganya fungsi trigger/event-trigger; dipanggil langsung akan error, bukan eskalasi.
Hygiene: cabut EXECUTE dari `PUBLIC, anon, authenticated`; trigger tetap jalan.

### SEC-05 — LOW — `settings` dapat dibaca semua user terautentikasi

Policy `Authenticated can view settings` (`qual = true`). Isi tabel saat ini hanya
`library_info` (108 byte). Tidak sensitif, tetapi jika nanti menyimpan konfigurasi internal,
policy perlu dipersempit.

### SEC-06 — LOW — Dependency

`npm audit --omit=dev`: **6 vulnerabilities (1 critical, 5 high)**.

| Paket | Severity | Jalur | Catatan |
|---|---|---|---|
| `cross-spawn 7.0.6` | critical | `@capacitor/cli` (build tool, ada di `dependencies`) | command injection di Windows; CI jalan di Ubuntu |
| `@grpc/grpc-js 1.9.16` | high | `firebase` → `@firebase/firestore` | aplikasi **tidak** mengimpor `firebase/firestore`; grpc tidak ikut bundle |

**Rekomendasi:** `npm audit fix` untuk cross-spawn; pindahkan build tool (`vite`,
`@vitejs/plugin-react`, `@capacitor/cli`, `@tailwindcss/vite`) ke `devDependencies`;
pantau update `firebase` (jangan `audit fix --force`, itu menurunkan ke v9 dan breaking).

### SEC-07 — LOW — GitHub security features mati

- Secret scanning: **disabled** (HTTP 404).
- Dependabot alerts: **disabled** (HTTP 403).

**Rekomendasi:** aktifkan keduanya (gratis untuk repo publik).

### SEC-08 — LOW — Keystore & private key di disk

- `android/app/release.keystore` ada, password kemungkinan `changeit` (lemah).
- Tidak pernah masuk git history; tidak ada di repo.
- `private.b64` (Ed25519 manifest signing) ada di root proyek (gitignored).

**Rekomendasi:** setelah rilis berikutnya, ganti password keystore (update
`ANDROID_KEYSTORE_BASE64` + `ANDROID_KEYSTORE_PASSWORD`), dan pindahkan `private.b64` ke
lokasi terenkripsi di luar folder proyek.

### SEC-09 — INFO — CI `ci.yml` tanpa blok `permissions`

Workflow release sudah `contents: read`; `ci.yml` belum. Tambahkan:

```yaml
permissions:
  contents: read
```

### SEC-10 — INFO — Release Android tidak diminify

`minifyEnabled false` (default Capacitor). Bukan celah, hanya memudahkan reverse engineering.
Opsional: aktifkan R8/minify + keep rules setelah diuji.

### SEC-11 — INFO — Rantai kepercayaan updater (baik)

- Public key Ed25519 di-pin di `src/services/updateService.ts`; **cocok** dengan `public.b64`.
- `latest.json` wajib bertanda tangan; signature diverifikasi sebelum dipakai.
- URL unduhan dibatasi allowlist (`storage.googleapis.com`, `github.com`, host Supabase) +
  pola nama file.
- Hash APK tidak diverifikasi di klien, tetapi Android Package Installer memverifikasi
  signature APK terhadap app terpasang — jalur update tetap aman selama signing key tidak bocor.
- `REQUEST_INSTALL_PACKAGES` memang dibutuhkan updater; manifest memakai `allowBackup=false`,
  `cleartext=false`.

### SEC-12 — INFO — Header keamanan web (baik)

- CSP ada di `index.html` dan `vercel.json` (`default-src 'self'`, `object-src 'none'`,
  `script-src 'self'`).
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
- Tidak ditemukan `dangerouslySetInnerHTML`, `eval`, `new Function`, atau `innerHTML =` di `src`.

---

## 3. Bukti positif (RLS & fungsi)

| Pemeriksaan | Hasil |
|---|---|
| RLS aktif di semua tabel `public` | 16/16 tabel `relrowsecurity = true` |
| `books`, `loans` | policy `ALL` dengan `owner_id = auth.uid()` |
| `profiles` | SELECT/UPDATE hanya baris sendiri |
| `user_roles` | SELECT hanya milik sendiri; mutasi hanya lewat RPC admin |
| `access_requests` | SELECT sendiri atau Administrator |
| `push_subscriptions` | SELECT/INSERT/UPDATE/DELETE hanya milik sendiri |
| `authors/categories/publishers/book_*` | hanya baca, dibatasi katalog sendiri |
| `roles`, `permissions`, `role_permissions` | RLS tanpa policy → deny-all untuk user biasa |
| `set_library_user_role` | wajib Administrator; hanya Owner bisa assign Owner; last Owner tak bisa diturunkan |
| `list_library_role_assignments` | wajib Administrator |
| Semua fungsi `SECURITY DEFINER` | `search_path` tetap (tidak ada yang tanpa config) |
| Schema `public` | `anon`/`authenticated` **tidak** punya CREATE |
| RPC aplikasi | hanya `authenticated`; `anon` tidak bisa memanggil |
| Storage `book-covers` | uji RLS: folder sendiri lolos, folder user lain `42501` |
| Edge Functions | hanya `book-metadata` (JWT) + `send-update-push` (secret constant-time) |
| Migration history | 32/32 sinkron |
| `.env` lokal | hanya URL + publishable key (publik by design) |

---

## 4. Urutan tindakan

### P0 — sebelum rilis

1. Revoke Gemini key (tidak dipakai kode).
2. Rotasi Google Books key → set secret Supabase → deploy ulang `book-metadata` → revoke key lama.
3. Cek dashboard Auth: konfirmasi email ON, signup sesuai kebutuhan.

### P1 — setelah rilis / sebelum publikasi luas

4. Migrasi revoke grant `TRUNCATE/TRIGGER/REFERENCES/MAINTAIN` dari `anon`/`authenticated`.
5. Revoke EXECUTE fungsi trigger dari `PUBLIC, anon, authenticated`.
6. Aktifkan GitHub secret scanning + Dependabot; tambah `permissions` di `ci.yml`.

### P2 — housekeeping

7. `npm audit fix`, rapikan `dependencies` vs `devDependencies`.
8. Ganti password keystore; pindahkan `private.b64` keluar folder proyek.
9. Opsional: persempit policy SELECT `settings`.

---

## 5. Perintah verifikasi (read-only, aman diulang)

```text
npx supabase db query --remote --read-only "SELECT ..."   # RLS, ACL, fungsi
npx supabase functions list --project-ref jrlpwmsgptayfymguhnl
npx supabase secrets list --project-ref jrlpwmsgptayfymguhnl   # hanya nama + hash
npx supabase migration list --linked
npm audit --omit=dev
gh api repos/Mr-Young-62/mini-book/secret-scanning/alerts
```

Tidak ada nilai secret yang dicetak selama audit ini.
