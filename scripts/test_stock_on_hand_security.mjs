import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile(
  new URL("../supabase/migrations/20261124235532_20261124120022_stock_on_hand_view_least_privilege.sql", import.meta.url),
  "utf8",
);
const integrationTest = await readFile(
  new URL("./test_supabase_migration.py", import.meta.url),
  "utf8",
);

test("stock_on_hand view grants are least-privilege", () => {
  assert.match(migration, /REVOKE ALL ON TABLE public\.stock_on_hand FROM PUBLIC, anon/);
  assert.match(migration, /REVOKE REFERENCES, TRIGGER, TRUNCATE/);
  assert.match(migration, /FROM authenticated, service_role/);
  assert.match(migration, /GRANT SELECT ON TABLE public\.stock_on_hand TO authenticated/);
});

test("PostgreSQL integration suite verifies security_invoker and API-role privileges", () => {
  assert.match(integrationTest, /security_invoker=true/);
  assert.match(integrationTest, /API roles have unnecessary mutation privileges on stock_on_hand/);
});