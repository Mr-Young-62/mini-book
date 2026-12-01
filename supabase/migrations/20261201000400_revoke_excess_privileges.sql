-- Fase 4 hardening P1 (PTOS-02/03): grante excess + EXECUTE fungsi trigger.
--
-- Tujuan:
--  - Cabut grant berlebih (TRUNCATE/TRIGGER/REFERENCES/MAINTAIN) yang ada di
--    table schema `public` dari `anon` dan `authenticated`.
--  - Cabut semua grant table dari `anon` (only authenticated mendapat DML via RLS).
--  - Cabut EXECUTE dari fungsi trigger/event-trigger dari PUBLIC, anon, authenticated.
--  - BERI default privileges: objek baru di `public` tidak memberi anon/authenticated
--    TRUNCATE/TRIGGER/REFERENCES/MAINTAIN, aman untuk tabel/sequence.
--
-- Impact:
--  - Aplikasi (authenticated) tetap dapat SELECT/INSERT/UPDATE/DELETE di semua
--    tabel public melalui RLS; RPC add_book_atomic/update_book_atomic/list_* tetap jalan.
--  - Login (session create) tidak butuh akses table public: loadCloudSettings
--    hanya dipanggil setelah role sudah ada dan error non-fatal.
--  - Fungsi SECURITY DEFINER tetap berjalan (owner postgres); search_path tetap.
--  - Trigger event tetap mencegat (trigger execution tidak memerlukan EXECUTE).
--
-- Verifikasi: lanjut ke next step — ditulis nanti.

-- 1) Cabut excess grant dari anon/authenticated (tanpa matiin DML).
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON ALL TABLES IN SCHEMA public FROM authenticated;

-- 2) Hapus semua grant table dari anon (defense-in-depth).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

-- 3) Cabut EXECUTE dari fungsi trigger/event dari PUBLIC, anon, authenticated.
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_loan_owner FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable FROM PUBLIC, anon, authenticated;

-- 4) Default privileges: objek baru di public tidak boleh memberinya anon/authenticated
--    TRUNCATE/TRIGGER/REFERENCES/MAINTAIN. Authenticated tetap mendapat DML (arwd) via default.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
