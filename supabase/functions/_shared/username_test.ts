import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isValidUsername, normalizeUsername, syntheticLoginEmail } from "./username.ts";

Deno.test("normalizes usernames consistently", () => {
  assertEquals(normalizeUsername("  Mahmoud_01 "), "mahmoud_01");
});

Deno.test("accepts supported usernames", () => {
  for (const value of ["abc", "worker_01", "a.b-c", "user.name"]) {
    assertEquals(isValidUsername(value), true);
  }
});

Deno.test("rejects invalid usernames", () => {
  for (const value of ["ab", "a bcd", "name@example.com", "bad/name", "a".repeat(41)]) {
    assertEquals(isValidUsername(value), false);
  }
});

Deno.test("uses a reserved non-deliverable domain for internal Auth identity", () => {
  assertEquals(syntheticLoginEmail("worker_01"), "worker_01@accounts.msfactory.example");
});
