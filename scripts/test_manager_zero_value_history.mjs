import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile(
  new URL("../supabase/migrations/20261125002018_manager_import_zero_value_history.sql", import.meta.url),
  "utf8",
);
const integrationTest = await readFile(
  new URL("./test_supabase_migration.py", import.meta.url),
  "utf8",
);

test("zero-value Manager invoices and vouchers remain in source history without blocking the import", () => {
  assert.match(migration, /v_zero_value_invoices:=v_zero_value_invoices\+1/);
  assert.match(migration, /v_zero_value_payments:=v_zero_value_payments\+1/);
  assert.doesNotMatch(migration, /raise exception 'قيمة المستند صفر/);
  assert.doesNotMatch(migration, /raise exception 'قيمة السند صفر/);
  assert.match(migration, /zero_value_invoices_kept_as_history/);
  assert.match(migration, /zero_value_payments_kept_as_history/);
  assert.match(migration, /where company_id=v_company_id and code=v_code/);
  assert.match(migration, /where company_id=v_company_id and code='MAIN'/);
  assert.match(migration, /where company_id=v_company_id and type=v_account_class/);
  assert.doesNotMatch(migration, /v_existing_id:=\d+/);
});

test("PostgreSQL integration suite verifies source rows and zero journal lines are retained", () => {
  assert.match(integrationTest, /Manager\.io zero-value invoices and vouchers are valid historical/);
  assert.match(integrationTest, /zero_lines == \(4, 0, 0\)/);
  assert.match(integrationTest, /original zero-value Manager source records were not retained/);
  assert.match(integrationTest, /zero_value_invoices_kept_as_history/);
  assert.match(integrationTest, /zero_value_payments_kept_as_history/);
});