-- The RPCs enforce auth.uid() and settings:manage internally; remove the
-- unnecessary anon/PUBLIC EXECUTE path and grant the intended signed-in role.
REVOKE ALL ON FUNCTION public.get_manager_import_source_object_types(integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_object_types(integer,integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_manager_import_source_objects(integer,integer,text,text,integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_objects(integer,integer,text,text,integer,integer) TO authenticated;
