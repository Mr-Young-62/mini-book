-- Checks whether an email address is registered in auth.users.
-- Strictly restricted to service_role (never callable by anon/authenticated)
-- so only the rate-limited Edge Function can invoke it on failed logins.

CREATE OR REPLACE FUNCTION public.check_email_registered(p_email TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(email) = lower(btrim(p_email))
  );
$$;

REVOKE ALL ON FUNCTION public.check_email_registered(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_email_registered(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.check_email_registered(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.check_email_registered(TEXT) TO service_role;
