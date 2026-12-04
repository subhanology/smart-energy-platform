import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateEnv } from '../src/config/env.validation';

const ok = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', JWT_ACCESS_SECRET: 'a'.repeat(48) };

test('valid environment passes and applies defaults', () => {
  const env = validateEnv({ ...ok, PORT: '4000' });
  assert.equal(env.PORT, 4000);
  assert.equal(env.JWT_ACCESS_EXPIRES_IN, '15m');
  assert.equal(env.REFRESH_TOKEN_DAYS, 7);
});

test('startup is refused for a missing, short or placeholder secret', () => {
  assert.throws(() => validateEnv({ DATABASE_URL: ok.DATABASE_URL }), /JWT_ACCESS_SECRET/);
  assert.throws(() => validateEnv({ ...ok, JWT_ACCESS_SECRET: 'short' }), /at least 32/);
  assert.throws(() => validateEnv({ ...ok, JWT_ACCESS_SECRET: 'REPLACE_WITH_A_LONG_RANDOM_SECRET_VALUE_1234' }), /placeholder/);
});

test('production requires secure cookies', () => {
  assert.throws(() => validateEnv({ ...ok, NODE_ENV: 'production', COOKIE_SECURE: 'false' }), /COOKIE_SECURE/);
  assert.doesNotThrow(() => validateEnv({ ...ok, NODE_ENV: 'production', COOKIE_SECURE: 'true' }));
});
