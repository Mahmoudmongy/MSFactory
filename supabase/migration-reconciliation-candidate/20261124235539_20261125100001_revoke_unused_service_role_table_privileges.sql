-- service_role already has BYPASSRLS and only needs application DML privileges.
-- REFERENCES, TRIGGER, TRUNCATE and MAINTAIN are administrative capabilities and
-- are not required by the application's server-side data operations.
REVOKE REFERENCES, TRIGGER, TRUNCATE, MAINTAIN
  ON ALL TABLES IN SCHEMA public FROM service_role;

-- Prevent future tables created by the migration owner from inheriting these
-- unnecessary administrative privileges.
ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public
  REVOKE REFERENCES, TRIGGER, TRUNCATE, MAINTAIN ON TABLES FROM service_role;
