-- Repair live payment-batch guard drift without reusing migration versions that
-- are already present in the remote migration ledger.
--
-- The live catalog had the legacy-only edit guard and no per-screen write check,
-- even though the historical migration versions were marked as applied. Patch
-- the existing private implementation in-place, failing closed if its expected
-- baseline is not present.

DO $migration$
DECLARE
  v_function regprocedure := to_regprocedure(
    'private.update_payment_batch_screen_internal(integer,integer,jsonb)'
  );
  v_definition text;
  v_old_declare text := E'DECLARE\n  v_profile_id integer;';
  v_new_declare text := E'DECLARE\n  v_profile_id integer;\n  v_screen text;';
  v_old_auth text := E'  v_profile_id := private.current_profile_id();\n  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,''payment:manage'') THEN\n    RAISE EXCEPTION ''Payment management permission required'' USING ERRCODE=''42501'';\n  END IF;';
  v_new_auth text := E'  v_profile_id := private.current_profile_id();\n  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,''payment:manage'') THEN\n    RAISE EXCEPTION ''Payment management permission required'' USING ERRCODE=''42501'';\n  END IF;\n\n  v_screen := CASE p_payload->>''kind'' WHEN ''receive'' THEN ''rc'' WHEN ''spend'' THEN ''py'' ELSE NULL END;\n  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,''write'') THEN\n    RAISE EXCEPTION ''Write permission for the replacement payment screen is required'' USING ERRCODE=''42501'';\n  END IF;';
  v_old_select text := E'  SELECT * INTO v_first\n  FROM public.payments\n  WHERE id=p_payment_id AND company_id=p_company_id\n  FOR UPDATE;\n  IF NOT FOUND THEN\n    RAISE EXCEPTION ''Payment not found'' USING ERRCODE=''P0002'';\n  END IF;';
  v_new_select text := E'  SELECT * INTO v_first\n  FROM public.payments\n  WHERE id=p_payment_id AND company_id=p_company_id\n  FOR UPDATE;\n  IF NOT FOUND THEN\n    RAISE EXCEPTION ''Payment not found'' USING ERRCODE=''P0002'';\n  END IF;\n\n  v_screen := CASE v_first.kind WHEN ''receive'' THEN ''rc'' WHEN ''spend'' THEN ''py'' ELSE NULL END;\n  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,''write'') THEN\n    RAISE EXCEPTION ''Write permission for this payment screen is required'' USING ERRCODE=''42501'';\n  END IF;';
  v_old_guard text := E'  IF EXISTS (\n    SELECT 1\n    FROM public.import_mappings im\n    JOIN public.payments p\n      ON p.id=im.local_id AND p.company_id=im.company_id\n    WHERE im.company_id=p_company_id\n      AND im.source=''manager'' AND im.entity=''payment''\n      AND p.id=ANY(v_payment_ids)\n  ) THEN\n    RAISE EXCEPTION ''Manager.io-imported payments are protected from editing''\n      USING ERRCODE=''55000'';\n  END IF;';
  v_new_guard text := E'  IF EXISTS (\n    SELECT 1 FROM public.payments p\n    WHERE p.company_id=p_company_id AND p.id=ANY(v_payment_ids)\n      AND (\n        p.batch_key LIKE ''manager-import:%''\n        OR private.is_manager_imported_record(p_company_id,''payment'',p.id)\n      )\n  ) THEN\n    RAISE EXCEPTION ''Manager.io-imported payments are protected from editing''\n      USING ERRCODE=''55000'';\n  END IF;';
BEGIN
  IF v_function IS NULL THEN
    RAISE EXCEPTION 'Expected private.update_payment_batch_screen_internal is missing';
  END IF;
  IF to_regprocedure('private.is_manager_imported_record(integer,text,integer)') IS NULL
     OR to_regprocedure('private.has_screen_access(integer,text,text)') IS NULL THEN
    RAISE EXCEPTION 'Required payment authorization/provenance helpers are missing';
  END IF;

  v_definition := pg_get_functiondef(v_function);

  IF position('private.has_screen_access(p_company_id,v_screen' IN v_definition) > 0
     AND position('v_screen := CASE p_payload->>' IN v_definition) > 0
     AND position('private.is_manager_imported_record(p_company_id,''payment'',p.id)' IN v_definition) > 0
     AND position('manager-import:%' IN v_definition) > 0 THEN
    RETURN;
  END IF;

  IF position(v_old_declare IN v_definition) = 0
     OR position(v_old_auth IN v_definition) = 0
     OR position(v_old_select IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Payment-batch function baseline differs; refusing an unsafe text patch';
  END IF;

  v_definition := replace(v_definition,v_old_declare,v_new_declare);
  v_definition := replace(v_definition,v_old_auth,v_new_auth);
  v_definition := replace(v_definition,v_old_select,v_new_select);

  -- A clean replay already has the new provenance guard from migration
  -- 20261129230000. The live database, despite recording that version, still
  -- has the older legacy-only guard. Handle both baselines safely.
  IF position('private.is_manager_imported_record(p_company_id,''payment'',p.id)' IN v_definition) = 0
     OR position('manager-import:%' IN v_definition) = 0 THEN
    IF position(v_old_guard IN v_definition) = 0 THEN
      RAISE EXCEPTION 'Payment provenance guard baseline differs; refusing an unsafe text patch';
    END IF;
    v_definition := replace(v_definition,v_old_guard,v_new_guard);
  END IF;

  IF position('private.has_screen_access(p_company_id,v_screen' IN v_definition) = 0
     OR position('private.is_manager_imported_record(p_company_id,''payment'',p.id)' IN v_definition) = 0
     OR position('manager-import:%' IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Payment-batch guard patch did not produce all required checks';
  END IF;

  EXECUTE v_definition;
END
$migration$;
