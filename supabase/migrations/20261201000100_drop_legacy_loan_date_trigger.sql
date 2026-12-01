-- Drop the legacy loans date-sync trigger.
--
-- The live project still had a remote-only trigger, sync_loans_date_columns,
-- which copied loan_date -> loaned_at and return_date -> returned_at on every
-- write. Those legacy columns were removed by 20261201000000, so the trigger
-- now raises `record "new" has no field "loaned_at"` on every loan insert.
--
-- The trigger was never part of the migration history (remote drift). New
-- installs never create it; this migration removes it from the existing
-- project. borrowed_at / returned_at are now written directly by the client
-- and create_loan_atomic.

DROP TRIGGER IF EXISTS sync_loans_date_columns ON public.loans;
DROP FUNCTION IF EXISTS public.sync_loans_date_columns();

NOTIFY pgrst, 'reload schema';
