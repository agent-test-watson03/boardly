import assert from 'node:assert/strict';
import test from 'node:test';
import { registrationSchema, loginSchema } from '../src/lib/auth-validation.ts';
import { hashPassword, verifyPassword } from '../src/lib/password.ts';
import { generateSessionToken, hashSessionToken } from '../src/lib/session-token.ts';
import {
  AUTH_ATTEMPT_LIMIT,
  AUTH_ATTEMPT_WINDOW_MS,
  authAttemptIdentityHash,
  getAuthAttemptRetryAfterSeconds,
  isAuthAttemptAllowed,
} from '../src/lib/auth-attempt-policy.ts';

test('registration normalizes email and name', () => {
  const input = registrationSchema.parse({
    fullName: '  Ada Lovelace  ',
    email: ' ADA@EXAMPLE.COM ',
    password: 'correct horse battery staple',
    termsAccepted: true,
  });

  assert.equal(input.fullName, 'Ada Lovelace');
  assert.equal(input.email, 'ada@example.com');
  assert.equal(input.termsAccepted, true);
});

test('registration requires explicit terms acceptance', () => {
  const input = {
    fullName: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'correct horse battery staple',
  };

  assert.equal(registrationSchema.safeParse({ ...input, termsAccepted: false }).success, false);
  assert.equal(registrationSchema.safeParse(input).success, false);
  assert.equal(registrationSchema.safeParse({ ...input, termsAccepted: true }).success, true);
});

test('registration rejects invalid email and weak passwords', () => {
  assert.equal(
    registrationSchema.safeParse({
      fullName: 'Ada Lovelace',
      email: 'not-an-email',
      password: 'short',
    }).success,
    false
  );
});

test('login rejects invalid email and passwords bcrypt would truncate', () => {
  assert.equal(loginSchema.safeParse({ email: 'invalid', password: '' }).success, false);
  assert.equal(
    loginSchema.safeParse({ email: 'ada@example.com', password: 'a'.repeat(73) }).success,
    false
  );
});

test('password hashes verify only the original password', async () => {
  const password = 'correct horse battery staple';
  const passwordHash = await hashPassword(password);

  assert.notEqual(passwordHash, password);
  assert.match(passwordHash, /^\$2[aby]\$12\$/);
  assert.equal(await verifyPassword(password, passwordHash), true);
  assert.equal(await verifyPassword('wrong password', passwordHash), false);
});

test('session tokens are random and stored only as hashes', () => {
  const token = generateSessionToken();
  const secondToken = generateSessionToken();
  const tokenHash = hashSessionToken(token);

  assert.notEqual(token, secondToken);
  assert.equal(tokenHash, hashSessionToken(token));
  assert.notEqual(tokenHash, token);
  assert.match(tokenHash, /^[a-f0-9]{64}$/);
});

test('auth attempt limits use normalized, action-specific identities', () => {
  const loginHash = authAttemptIdentityHash('login', 'ADA@example.com');

  assert.equal(loginHash, authAttemptIdentityHash('login', 'ada@example.com'));
  assert.notEqual(loginHash, authAttemptIdentityHash('register', 'ada@example.com'));
  assert.match(loginHash, /^[a-f0-9]{64}$/);
  assert.equal(loginHash.includes('ada@example.com'), false);
});

test('auth attempt windows allow five attempts and provide a retry delay', () => {
  const start = new Date('2026-01-01T00:00:00Z');
  const now = new Date(start.getTime() + 60_000);

  assert.equal(isAuthAttemptAllowed(AUTH_ATTEMPT_LIMIT), true);
  assert.equal(isAuthAttemptAllowed(AUTH_ATTEMPT_LIMIT + 1), false);
  assert.equal(getAuthAttemptRetryAfterSeconds(start, start), AUTH_ATTEMPT_WINDOW_MS / 1000);
  assert.equal(getAuthAttemptRetryAfterSeconds(start, now), 14 * 60);
});
