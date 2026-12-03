-- Cloud backup for MeelieFont local library data.
-- Backup payload is JSON only (books/loans/library_info); no Supabase keys, tokens,
-- owner secrets, or service-role credentials are stored inside `data`.

CREATE TABLE IF NOT EXISTS public.backups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    app TEXT NOT NULL DEFAULT 'MeelieFont',
    schema_version INTEGER NOT NULL DEFAULT 1,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT backups_schema_version_check CHECK (schema_version = 1),
    CONSTRAINT backups_data_object_check CHECK (jsonb_typeof(data) = 'object'),
    CONSTRAINT backups_app_check CHECK (app = 'MeelieFont')
);

CREATE INDEX IF NOT EXISTS backups_owner_id_created_at_idx
    ON public.backups (owner_id, created_at DESC);

ALTER TABLE public.backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "backups_select_own" ON public.backups;
CREATE POLICY "backups_select_own" ON public.backups
    FOR SELECT TO authenticated
    USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "backups_insert_own" ON public.backups;
CREATE POLICY "backups_insert_own" ON public.backups
    FOR INSERT TO authenticated
    WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "backups_update_own" ON public.backups;
CREATE POLICY "backups_update_own" ON public.backups
    FOR UPDATE TO authenticated
    USING (owner_id = (SELECT auth.uid()))
    WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "backups_delete_own" ON public.backups;
CREATE POLICY "backups_delete_own" ON public.backups
    FOR DELETE TO authenticated
    USING (owner_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.backups TO authenticated;
REVOKE ALL ON public.backups FROM anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON public.backups FROM authenticated;
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON public.backups FROM anon;

NOTIFY pgrst, 'reload schema';
