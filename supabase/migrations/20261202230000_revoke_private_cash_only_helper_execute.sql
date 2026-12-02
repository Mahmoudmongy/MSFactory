-- The cash-only predicate is an implementation detail used by the
-- SECURITY DEFINER public journal wrappers. It must not be callable directly
-- by signed-in clients because it does not perform its own tenant permission
-- check.
REVOKE ALL ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  FROM PUBLIC,anon,authenticated;
