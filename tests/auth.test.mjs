import test from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorized } from '../src/auth.mjs';

const token = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGH';

test('accepts the exact bearer token', () => {
  assert.equal(isAuthorized(`Bearer ${token}`, token), true);
});

test('rejects absent, malformed, short, or incorrect credentials', () => {
  assert.equal(isAuthorized(undefined, token), false);
  assert.equal(isAuthorized(`Basic ${token}`, token), false);
  assert.equal(isAuthorized('Bearer short', token), false);
  assert.equal(isAuthorized(`Bearer ${'x'.repeat(token.length)}`, token), false);
  assert.equal(isAuthorized(`Bearer ${token}`, 'short'), false);
});
