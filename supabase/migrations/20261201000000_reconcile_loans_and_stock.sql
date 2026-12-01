-- Reconcile drifted loans/books schema with the code that is already deployed.
--
-- Why: migration 20261127000000_book_stock_count.sql is recorded as applied, but
-- the live project has no books.stock_count column, and public.loans is still in
-- its legacy shape (loaned_at / loan_date / return_date, no item_name /
-- borrowed_at). As a result create_loan_atomic fails at runtime (42703) and every
-- client-side loan insert fails too.
--
-- This migration is idempotent and backfills the one legacy loan row before
-- dropping legacy columns.

-- ---------------------------------------------------------------------------
-- 1. books.stock_count
-- ---------------------------------------------------------------------------
ALTER TABLE public.books ADD COLUMN IF NOT EXISTS stock_count INTEGER;
UPDATE public.books SET stock_count = 1 WHERE stock_count IS NULL;
ALTER TABLE public.books ALTER COLUMN stock_count SET DEFAULT 1;
ALTER TABLE public.books ALTER COLUMN stock_count SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.books'::regclass
      AND conname = 'books_stock_count_check'
  ) THEN
    ALTER TABLE public.books
      ADD CONSTRAINT books_stock_count_check CHECK (stock_count >= 1);
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. loans: add the new columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS item_name TEXT;
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS borrowed_at DATE;

-- Backfill from the book title / legacy dates. Runs before the legacy columns
-- are dropped.
UPDATE public.loans AS l
SET item_name = COALESCE(NULLIF(btrim(l.item_name), ''), b.title, 'Item'),
    borrowed_at = COALESCE(l.borrowed_at, l.loan_date, l.loaned_at::date, CURRENT_DATE)
FROM public.books AS b
WHERE b.id = l.book_id
  AND (
    l.item_name IS NULL
    OR btrim(l.item_name) = ''
    OR l.borrowed_at IS NULL
  );

-- Catch any row that could not join a book (defensive; legacy book_id was NOT NULL).
UPDATE public.loans
SET item_name = COALESCE(NULLIF(btrim(item_name), ''), 'Item'),
    borrowed_at = COALESCE(borrowed_at, loan_date, loaned_at::date, CURRENT_DATE)
WHERE item_name IS NULL OR btrim(item_name) = '' OR borrowed_at IS NULL;

-- Preserve the legacy return date in the timestamptz column.
UPDATE public.loans
SET returned_at = (return_date::timestamp AT TIME ZONE 'UTC')
WHERE returned_at IS NULL AND return_date IS NOT NULL;

ALTER TABLE public.loans ALTER COLUMN item_name SET NOT NULL;
ALTER TABLE public.loans ALTER COLUMN borrowed_at SET NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. loans: book_id becomes optional; deleting a book nulls the link
-- ---------------------------------------------------------------------------
ALTER TABLE public.loans ALTER COLUMN book_id DROP NOT NULL;

ALTER TABLE public.loans DROP CONSTRAINT IF EXISTS loans_book_id_fkey;
ALTER TABLE public.loans
  ADD CONSTRAINT loans_book_id_fkey
  FOREIGN KEY (book_id) REFERENCES public.books(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- 4. loans: replace legacy constraints (they reject backdated loans)
-- ---------------------------------------------------------------------------
ALTER TABLE public.loans DROP CONSTRAINT IF EXISTS loans_due_date_check;
ALTER TABLE public.loans DROP CONSTRAINT IF EXISTS loans_return_date_check;
ALTER TABLE public.loans DROP CONSTRAINT IF EXISTS loans_due_after_borrowed;
ALTER TABLE public.loans
  ADD CONSTRAINT loans_due_after_borrowed CHECK (due_date >= borrowed_at);

-- ---------------------------------------------------------------------------
-- 5. loans: allow multiple active loans per book (multi-copy stock)
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS public.loans_one_active_loan_per_book;

-- Defensive: drop any other unique index on loans that covers book_id, because
-- a unique book_id would cap every book at one active loan regardless of stock.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'loans'
      AND indexdef ILIKE 'CREATE UNIQUE INDEX%'
      AND indexdef ILIKE '%book_id%'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS public.%I', r.indexname);
  END LOOP;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_loans_book_active
  ON public.loans (book_id)
  WHERE returned_at IS NULL;

-- ---------------------------------------------------------------------------
-- 6. loans: drop legacy columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.loans DROP COLUMN IF EXISTS loaned_at;
ALTER TABLE public.loans DROP COLUMN IF EXISTS loan_date;
ALTER TABLE public.loans DROP COLUMN IF EXISTS return_date;

-- ---------------------------------------------------------------------------
-- 7. create_loan_atomic: raise when a supplied book is missing/not owned
-- ---------------------------------------------------------------------------
-- Previously the stock check was silently skipped when the book lookup found
-- nothing, letting callers attach a loan to a book they do not own. Missing
-- books now raise a distinct error code (P0002) so the client does not confuse
-- it with the insufficient-stock message (P0001).
CREATE OR REPLACE FUNCTION public.create_loan_atomic(
  p_book_id UUID,
  p_item_name TEXT,
  p_borrower_name TEXT,
  p_borrowed_at DATE,
  p_due_date DATE,
  p_notes TEXT DEFAULT NULL
) RETURNS public.loans
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner UUID := auth.uid();
  v_stock INTEGER;
  v_active INTEGER;
  v_loan public.loans;
BEGIN
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_item_name IS NULL OR btrim(p_item_name) = '' THEN
    RAISE EXCEPTION 'item_name is required' USING ERRCODE = '22023';
  END IF;
  IF p_borrower_name IS NULL OR btrim(p_borrower_name) = '' THEN
    RAISE EXCEPTION 'borrower_name is required' USING ERRCODE = '22023';
  END IF;
  IF p_borrowed_at IS NULL OR p_due_date IS NULL THEN
    RAISE EXCEPTION 'borrowed_at and due_date are required' USING ERRCODE = '22023';
  END IF;
  IF p_due_date < p_borrowed_at THEN
    RAISE EXCEPTION 'due_date must not be before borrowed_at' USING ERRCODE = '22023';
  END IF;

  -- Only books owned by the caller can back a stock-checked loan.
  IF p_book_id IS NOT NULL THEN
    SELECT b.stock_count INTO v_stock
    FROM public.books b
    WHERE b.id = p_book_id
      AND b.owner_id = v_owner
      AND b.deleted_at IS NULL
    FOR UPDATE;  -- serialize concurrent loan creation on this book

    IF NOT FOUND THEN
      RAISE EXCEPTION 'book not found or not owned by caller: %', p_book_id
        USING ERRCODE = 'P0002';
    END IF;

    SELECT COUNT(*) INTO v_active
    FROM public.loans l
    WHERE l.book_id = p_book_id
      AND l.returned_at IS NULL;

    IF v_active >= COALESCE(v_stock, 1) THEN
      RAISE EXCEPTION 'insufficient stock for book %', p_book_id
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO public.loans (
    owner_id, book_id, item_name, borrower_name, borrowed_at, due_date, notes
  )
  VALUES (
    v_owner, p_book_id, btrim(p_item_name), btrim(p_borrower_name),
    p_borrowed_at, p_due_date, p_notes
  )
  RETURNING * INTO v_loan;

  RETURN v_loan;
END;
$$;

REVOKE ALL ON FUNCTION public.create_loan_atomic(UUID, TEXT, TEXT, DATE, DATE, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_loan_atomic(UUID, TEXT, TEXT, DATE, DATE, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_loan_atomic(UUID, TEXT, TEXT, DATE, DATE, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
