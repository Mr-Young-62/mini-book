# Dokumentasi Riwayat Pengembangan & Handover — MeelieFont Mini Library

Direktori ini berisi catatan sistematis seluruh perubahan, audit desain, optimasi performa, *security hardening*, struktur database & RBAC, hasil pengujian aktual, serta panduan handover dari **Phase 1 sampai Phase 5**.

Semua dokumen disusun strictly berdasarkan bukti pada kode sumber, konfigurasi, migrasi SQL, workflow CI/CD, dan output perintah pengujian yang benar-benar dijalankan.

---

## Indeks Navigasi Dokumen

### 1. Ringkasan, Panduan Utama & Riwayat
- [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) — Gambaran produk, stack teknologi, identitas desain *Editorial Botanical Reading Room*, serta target platform.
- [DEVELOPER_HANDOVER.md](./DEVELOPER_HANDOVER.md) — Panduan onboarding lengkap untuk developer baru atau AI coding agent (setup, env, tes, migrasi, deploy, dan pekerjaan lanjutan).
- [CHANGELOG.md](./CHANGELOG.md) — Ringkasan kronologis perubahan terverifikasi dari rilis awal hingga Phase 5.
- [DECISION_LOG.md](./DECISION_LOG.md) — Log keputusan teknis penting beserta alasan, dampak, dan status verifikasi.
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — Register masalah *Resolved*, *Pending*, *Blocked*, *Accepted Risk*, dan *Needs Verification*.

### 2. Dokumentasi Per Fase (Phase 1–5)
- [PHASE_1_UI_UX_AUDIT.md](./PHASE_1_UI_UX_AUDIT.md) — Audit UI/UX menyeluruh, standarisasi token M3 Botanical, branding (`BrandMark`), dan modularisasi halaman.
- [PHASE_2_QUALITY_POLISH.md](./PHASE_2_QUALITY_POLISH.md) — QA visual multi-viewport (Mode Lokal), polish UX, optimasi *code splitting* & lazy `@zxing/library`, audit RBAC, ESLint, RTL, dan Playwright.
- [PHASE_3_RELEASE_VERIFICATION.md](./PHASE_3_RELEASE_VERIFICATION.md) — Audit ESLint (`0` warning), validasi error recovery backup JSON, runbook staging & perangkat fisik, dan gerbang kesiapan rilis.
- [PHASE_4_SECURITY_HARDENING.md](./PHASE_4_SECURITY_HARDENING.md) — `npm audit fix` non-breaking, penutupan enumerasi email default pada `check-login-email`, rollback atomik backup lokal, gerbang `verify` CI/CD, dan skrip staging [verify-staging-rbac.mjs](../../scripts/verify-staging-rbac.mjs).
- [PHASE_5_FINAL_RELEASE.md](./PHASE_5_FINAL_RELEASE.md) — Gerbang rilis final Phase 5, kompilasi paket dokumentasi handover, pemeriksaan konsistensi lintas berkas, dan keputusan rilis.

### 3. Dokumentasi Teknis Lintas Modul
- [ARCHITECTURE_CHANGES.md](./ARCHITECTURE_CHANGES.md) — Modularisasi halaman & komponen, *code splitting*, alur data React + Supabase + Capacitor + Tauri.
- [SECURITY_CHANGES.md](./SECURITY_CHANGES.md) — Autentikasi, mitigasi enumerasi email, Edge Functions, `LOCK_SUPABASE_CONFIG`, CSP/headers, env/secrets, dan status kerentanan dependensi.
- [DATABASE_AND_RBAC.md](./DATABASE_AND_RBAC.md) — Daftar 35 migrasi SQL, RLS, peran (`Owner`, `Administrator`, `Librarian`, `Member`), RPC keamanan, dan prosedur uji staging.
- [TESTING_AND_VALIDATION.md](./TESTING_AND_VALIDATION.md) — Cakupan Vitest/RTL, Playwright E2E, TypeScript + ESLint, production build, `cap copy`, `npm audit`, serta batas hal yang belum teruji.

### Dokumen Proyek Terkait
- [README.md](../../README.md) — Dokumentasi utama instalasi, migrasi, dan rilis.
- [DESIGN.md](../../DESIGN.md) — Spesifikasi resmi sistem desain *Editorial Botanical Reading Room*.
- [docs/reports/RELEASE-READINESS.md](../reports/RELEASE-READINESS.md) — Runbook operasional deployment & rollback.
- [scripts/README.md](../../scripts/README.md) — Daftar skrip utilitas CI/CD dan diagnostik.

---

## Aturan Pemeliharaan Dokumentasi

Agar dokumentasi di folder ini tetap akurat bagi tim maupun AI coding agent berikutnya:
1. Setiap perubahan fitur atau alur penting **wajib** memperbarui dokumen terkait sebelum merge.
2. Perubahan autentikasi, Edge Function, CSP, atau kerentanan dependensi **wajib** memperbarui [SECURITY_CHANGES.md](./SECURITY_CHANGES.md).
3. Perubahan modularisasi, *bundle splitting*, layanan, atau wrapper native **wajib** memperbarui [ARCHITECTURE_CHANGES.md](./ARCHITECTURE_CHANGES.md).
4. Penambahan atau modifikasi migrasi SQL, tabel, policy RLS, atau RPC **wajib** memperbarui [DATABASE_AND_RBAC.md](./DATABASE_AND_RBAC.md).
5. Perubahan blocker, temuan QA, atau status rilis **wajib** memperbarui [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) dan [CHANGELOG.md](./CHANGELOG.md).
6. **Jangan menghapus riwayat perubahan lama** dari laporan fase maupun log keputusan demi menjaga ketertelusuran audit.
