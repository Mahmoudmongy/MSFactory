import test from 'node:test';
import assert from 'node:assert/strict';
import { redactText, redactUrl, sanitizeContext } from '../legacy/js/error-redaction.mjs';

test('redacts credentials and PKCE values from absolute URLs while retaining safe filters', () => {
  const value = redactUrl('https://example.test/app/auth?code=pkce-secret&access_token=abc&company=7#access_token=fragment-secret');
  const url = new URL(value);
  assert.equal(url.searchParams.get('code'), '[REDACTED]');
  assert.equal(url.searchParams.get('access_token'), '[REDACTED]');
  assert.equal(url.searchParams.get('company'), '7');
  assert.equal(url.hash, '');
});

test('keeps relative API paths and strips secret query values', () => {
  assert.equal(redactUrl('/rest/v1/items?select=*&apikey=public-secret'), '/rest/v1/items?select=*&apikey=%5BREDACTED%5D');
});

test('redacts bearer credentials, JSON secret fields and JWT-shaped strings', () => {
  const safe = redactText('Bearer eyJabcdefghijk.abcdefghijk.abcdefghijk access_token=abc123 code=pkce state=csrf {"password":"pw123"}');
  assert.match(safe, /Bearer \[REDACTED\]/);
  assert.match(safe, /access_token=\[REDACTED\]/);
  assert.match(safe, /password":"\[REDACTED\]/);
  assert.doesNotMatch(safe, /abc123|pw123|eyJabcdefghijk/);
});

test('sanitizes nested context by sensitive key and value', () => {
  const safe = sanitizeContext({ request: '/api?token=abc', authorization: 'Bearer abc', code: 'oauth-code', nested: { password: 'pw', state: 'csrf-state', screen: 'sale' } });
  assert.equal(safe.authorization, '[REDACTED]');
  assert.equal(safe.code, '[REDACTED]');
  assert.equal(safe.nested.state, '[REDACTED]');
  assert.equal(safe.nested.password, '[REDACTED]');
  assert.equal(safe.nested.screen, 'sale');
  assert.doesNotMatch(JSON.stringify(safe), /abc|pw/);
});

test('redacts OAuth code and state values embedded in error messages', () => {
  assert.equal(redactText('code=oauth-secret state=csrf-secret'), 'code=[REDACTED] state=[REDACTED]');
});
