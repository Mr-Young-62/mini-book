-- Create the public book-covers bucket and per-user write policies.
--
-- The client uploads compressed JPEG covers to `<uid>/<id>-<isbn>.jpg`.
-- Writes are restricted to the signed-in owner's folder; reads are public
-- because the bucket is public (public URL downloads bypass RLS).
--
-- Without this bucket, saving a book with a custom cover failed with
-- "Bucket not found" and the book was never cataloged.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'book-covers',
    'book-covers',
    TRUE,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Owners may insert objects only inside their own folder: <uid>/...
DROP POLICY IF EXISTS "book_covers_owner_insert" ON storage.objects;
CREATE POLICY "book_covers_owner_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'book-covers'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );

DROP POLICY IF EXISTS "book_covers_owner_update" ON storage.objects;
CREATE POLICY "book_covers_owner_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'book-covers'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    )
    WITH CHECK (
        bucket_id = 'book-covers'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );

DROP POLICY IF EXISTS "book_covers_owner_delete" ON storage.objects;
CREATE POLICY "book_covers_owner_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'book-covers'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );
