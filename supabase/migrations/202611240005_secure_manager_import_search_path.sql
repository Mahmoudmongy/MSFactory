-- Harden SECURITY DEFINER Manager import RPCs against temporary-schema shadowing.
-- Their relation/function references are schema-qualified; an empty search_path
-- makes that property explicit and prevents implicit pg_temp lookup.
ALTER FUNCTION public.approve_manager_import(integer) SET search_path = '';
ALTER FUNCTION public.archive_manager_import_copy(integer) SET search_path = '';
ALTER FUNCTION public.import_manager_transactions(integer) SET search_path = '';
ALTER FUNCTION public.value_manager_import_stock(integer) SET search_path = '';
ALTER FUNCTION public.allocate_manager_import_payments(integer) SET search_path = '';
ALTER FUNCTION public.reconcile_manager_import_stock(integer) SET search_path = '';
