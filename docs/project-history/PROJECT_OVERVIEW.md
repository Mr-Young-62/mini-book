# Project Overview — MeelieFont Mini Library

> Nav: [Index](./README.md) · [Architecture](./ARCHITECTURE_CHANGES.md) · [Developer Handover](./DEVELOPER_HANDOVER.md)

## 1. Deskripsi Produk

**MeelieFont Mini Library** adalah aplikasi manajemen perpustakaan mini lintas platform yang dirancang untuk sekolah, perpustakaan komunitas, laboratorium riset, dan koleksi pribadi. Aplikasi dapat berjalan dalam dua mode operasi:
- **Mode Cloud (Supabase):** Saat `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dikonfigurasi saat build, aplikasi mewajibkan autentikasi (email/password atau Google OAuth), menyimpan katalog buku, pinjaman, profil, sampul (`book-covers`), langganan notifikasi (`push_subscriptions`), dan cadangan cloud (`backups`) dengan isolasi Row Level Security (RLS) per akun serta kontrol peran RBAC.
- **Mode Lokal (Offline JSON):** Saat kredensial Supabase build-time kosong, data buku, pinjaman, dan pengaturan disimpan sementara di `localStorage` perangkat (`readowl_data_*`) lengkap dengan ekspor dan pemulihan berkas cadangan `.json`.

## 2. Identitas Visual & Desain

Berdasarkan [DESIGN.md](../../DESIGN.md), seluruh antarmuka mengikuti arah **Editorial Botanical Reading Room**:
- **Palet Warna (M3 Expressive Warm Paper 60-30-10):**
  - Permukaan utama linen hangat: Warm Paper (`#FAF7F0`), Sidebar (`#F2EDE2`), Container bertingkat (`#FFFEFB` hingga `#DDD5C5`).
  - Warna primer: Botanical Green (`#1B6D43`).
  - Aksen sekunder: Warm Honey (`#E8A224`) khusus CTA primer & status pinjaman aktif.
  - Aksen pelengkap: Botanical Plum (`#7D4E7D`), Sky (`#00687C`), Peach (`#A04124`), Warning (`#B84A27`), dan Error (`#BA1A1A`).
- **Tipografi:** `Newsreader` untuk tajuk editorial & judul buku, `Plus Jakarta Sans` untuk kontrol antarmuka, `JetBrains Mono` (`tabular-nums`) untuk ISBN, tanggal, dan angka stok.
- **Karakter Visual Khas:** Rak buku kayu 9-slice (`WoodenBookshelf.tsx` & `src/assets/bookshelf/`), kartu buku 3-nada (`BookCard.tsx`), simbol merek `BrandMark.tsx` (`public/icons/brand-symbol.svg`), dan ilustrasi ruang baca 2D (`LibraryIllustrations.tsx`).

## 3. Technology Stack

| Lapisan | Teknologi & Versi (sesuai `package.json`) | Keterangan |
| --- | --- | --- |
| Frontend UI | React `^19.0.1`, TypeScript `^7.0.2`, Tailwind CSS `^4.3.3` | Bundled dengan Vite `^8.3.0` (Rolldown) |
| Ikon | `lucide-react` `^0.546.0` | Standar `strokeWidth` 1.6–1.75 |
| Backend / Auth / Storage | `@supabase/supabase-js` `^2.118.0` | PostgREST, Auth, Storage, Edge Functions (Deno) |
| Mobile Native Container | Capacitor `^8.6.0` (`@capacitor/core`, `android`, `ios`, `browser`) | Package ID `org.readowl.library` |
| Desktop App | Tauri v2 (`@tauri-apps/api`, `plugin-updater`, `plugin-process`) | Windows (`.exe`/`.msi`) & macOS (`.dmg`/`.app.tar.gz`) |
| Barcode Scanner | Native `BarcodeDetector` + lazy fallback `@zxing/library` `^0.23.0` | EAN-13 / ISBN-13, ISBN-10, QR, upload foto |
| Push Notifications | Web Push (VAPID + `public/sw.js`) & `@capacitor-firebase/messaging` `^8.7.0` | Web/iOS PWA via `send-update-push`, Android via FCM |
| Testing & Lint | Vitest `^5.1.1`, Testing Library (`react`, `dom`, `jest-dom`), Playwright `^1.66.1`, ESLint `^10.17.0` | Berjalan lokal dan di GitHub Actions (`ci.yml`) |

## 4. Ringkasan Perjalanan Phase 1–5

1. **[Phase 1 — UI/UX Audit & Foundation](./PHASE_1_UI_UX_AUDIT.md):** Standarisasi desain sistem, pembuatan `BrandMark` & pemangkasan `meeliefont-logo.png`, serta pemecahan halaman monolitik menjadi subkomponen terstruktur.
2. **[Phase 2 — Visual QA, Polish, Performance & RBAC Audit](./PHASE_2_QUALITY_POLISH.md):** Uji responsif multi-viewport, perbaikan prioritas pinjaman terlambat, toast cap, fix remount Settings, lazy `@zxing/library` + code splitting, sinkronisasi `README.md` dengan migrasi RBAC, konfigurasi ESLint, RTL, dan Playwright E2E.
3. **[Phase 3 — Production Verification & Release Readiness](./PHASE_3_RELEASE_VERIFICATION.md):** Nol-warning ESLint (menutup 21 warning tanpa rule disable), pengujian pemulihan & penolakan cadangan JSON, penyusunan runbook rilis/rollback ([RELEASE-READINESS.md](../reports/RELEASE-READINESS.md)).
4. **[Phase 4 — Security Hardening & Final Release Gate](./PHASE_4_SECURITY_HARDENING.md):** Penambalan dependensi via `npm audit fix`, mitigasi anti-enumeration default pada `check-login-email`, rollback atomik restore lokal, penambahan gerbang `verify` di seluruh workflow CI/rilis, serta skrip uji staging [verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs).
5. **[Phase 5 — Final Release Gate & Documentation Package](./PHASE_5_FINAL_RELEASE.md):** Verifikasi menyeluruh lintas lint, unit/RTL test, E2E, production build, `cap copy`, `npm audit`, serta penyusunan paket dokumentasi lengkap di `docs/project-history/`.
