import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(
  new URL("../supabase/functions/username-login-preview/index.ts", import.meta.url),
  "utf8",
);
const legacySource = await readFile(
  new URL("../supabase/functions/username-login/index.ts", import.meta.url),
  "utf8",
);
const previewConfig = JSON.parse(await readFile(
  new URL("../cloudflare/wrangler.jsonc", import.meta.url),
  "utf8",
));
const productionConfig = JSON.parse(await readFile(
  new URL("../cloudflare/wrangler.production.jsonc", import.meta.url),
  "utf8",
));

function constantFrom(text, name) {
  const prefix = `const ${name} = "`;
  const start = text.indexOf(prefix);
  assert.ok(start >= 0, `${name} must be explicit`);
  const valueStart = start + prefix.length;
  const end = text.indexOf('"', valueStart);
  return text.slice(valueStart, end);
}

function buildOriginValidator(text, followingFunction) {
  const newline = String.fromCharCode(10);
  const normalized = text.split(String.fromCharCode(13)).join("");
  const start = normalized.indexOf("function isAllowedOrigin(");
  const marker = newline + "}" + newline + newline + "function " + followingFunction;
  const end = normalized.indexOf(marker, start);
  assert.ok(start >= 0 && end > start, "isAllowedOrigin must remain directly testable");
  const functionSource = normalized.slice(start, end + 2).replace("(origin: string)", "(origin)");
  const context = {
    URL,
    PREVIEW_HOST: constantFrom(text, "PREVIEW_HOST"),
    PRODUCTION_HOST: constantFrom(text, "PRODUCTION_HOST"),
  };
  if (text.includes('const PR_PREVIEW_HOST = "')) {
    context.PR_PREVIEW_HOST = constantFrom(text, "PR_PREVIEW_HOST");
  }
  vm.runInNewContext(
    functionSource + newline + "globalThis.isAllowedOrigin = isAllowedOrigin;",
    context,
  );
  return context.isAllowedOrigin;
}

test("Preview login allows the shared Preview, PR 16 Preview, and Production Worker hosts", () => {
  const previewHost = constantFrom(source, "PREVIEW_HOST");
  const prPreviewHost = constantFrom(source, "PR_PREVIEW_HOST");
  const productionHost = constantFrom(source, "PRODUCTION_HOST");
  const accountSuffix = previewHost.slice(previewConfig.name.length + 1);

  assert.equal(previewHost, `${previewConfig.name}.${accountSuffix}`);
  assert.equal(prPreviewHost, `msfactory-pr16-preview.${accountSuffix}`);
  assert.equal(productionHost, `${productionConfig.name}.${accountSuffix}`);
  assert.ok(source.includes("[PREVIEW_HOST, PR_PREVIEW_HOST, PRODUCTION_HOST]"));
  assert.ok(source.includes("msfactory-pr16-preview|msfactory-static-preview|msfactory"));
  assert.ok(!source.includes('"Access-Control-Allow-Origin": "*"'));
});

test("Preview login accepts only exact and versioned trusted Worker origins", () => {
  const allow = buildOriginValidator(source, "headersFor");
  const previewHost = constantFrom(source, "PREVIEW_HOST");
  const prPreviewHost = constantFrom(source, "PR_PREVIEW_HOST");
  const productionHost = constantFrom(source, "PRODUCTION_HOST");

  for (const host of [previewHost, prPreviewHost, productionHost]) {
    assert.equal(allow(`https://${host}`), true);
    assert.equal(allow(`https://abcdef12-${host}`), true);
  }
  assert.equal(allow("http://localhost:8788"), true);
  assert.equal(allow("http://127.0.0.1:8788"), true);
  assert.equal(allow(""), true);
  assert.equal(allow("https://evil.workers.dev"), false);
  assert.equal(allow("https://msfactory-pr16-preview.mahmoud-mongi86.workers.dev.evil.test"), false);
  assert.equal(allow("http://msfactory-pr16-preview.mahmoud-mongi86.workers.dev"), false);
  assert.equal(allow("http://localhost:3000"), false);
});

test("Legacy login remains restricted to the shared Preview and Production Workers", () => {
  const allow = buildOriginValidator(legacySource, "corsHeadersFor");
  const previewHost = constantFrom(legacySource, "PREVIEW_HOST");
  const productionHost = constantFrom(legacySource, "PRODUCTION_HOST");
  const prPreviewHost = "msfactory-pr16-preview.mahmoud-mongi86.workers.dev";

  assert.equal(allow(`https://${previewHost}`), true);
  assert.equal(allow(`https://${productionHost}`), true);
  assert.equal(allow(`https://abcdef12-${previewHost}`), true);
  assert.equal(allow(`https://abcdef12-${productionHost}`), true);
  assert.equal(allow(`https://${prPreviewHost}`), false);
  assert.equal(allow(`https://abcdef12-${prPreviewHost}`), false);
  assert.equal(allow("https://evil.workers.dev"), false);
  assert.equal(allow("http://localhost:8788"), true);
  assert.equal(allow(""), true);
});

test("Preview and Production Worker names share the configured Cloudflare account namespace", () => {
  assert.equal(previewConfig.name, "msfactory-static-preview");
  assert.equal(productionConfig.name, "msfactory");
  assert.equal(productionConfig.workers_dev, true);
});
